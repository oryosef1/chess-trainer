// The daily-reminder calendar file (js/remind.js): daily repeat, the Jerusalem zone, the escaping, folding and Hebrew.
import test from 'node:test';
import assert from 'node:assert/strict';
import { icsReminder, escapeText, fold, validTime, DEFAULT_AT, TZ, reminderWords } from '../js/remind.js';

const NOW = new Date('2026-12-19T08:00:00Z'); // 10:00 in Jerusalem (winter, UTC+2)
const lines = s => s.split('\r\n');
const field = (s, name) => lines(s).find(l => l.startsWith(name));

test('a daily repeat at the chosen time, in Asia/Jerusalem, with CRLF line ends', () => {
  const s = icsReminder({ at: '18:30', lang: 'en', url: 'https://example.org/app/#today', now: NOW });
  assert.ok(s.startsWith('BEGIN:VCALENDAR\r\n') && s.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(s), 'every line ends with CRLF');
  assert.ok(lines(s).includes('RRULE:FREQ=DAILY'));
  assert.equal(TZ, 'Asia/Jerusalem');
  assert.equal(field(s, 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20261219T183000');
  assert.equal(field(s, 'DTEND'), 'DTEND;TZID=Asia/Jerusalem:20261219T184500');
  assert.ok(lines(s).includes('TZID:Asia/Jerusalem'), 'the zone is described for calendars that do not know it');
  assert.equal(field(s, 'DTSTAMP'), 'DTSTAMP:20261219T080000Z');
  assert.ok(lines(s).includes('URL:https://example.org/app/#today'));
  assert.ok(field(s.replace(/\r\n /g, ''), 'DESCRIPTION:').includes('https://example.org/app/#today'));
  assert.ok(lines(s).includes('TRIGGER:PT0M'));
});
test('the default time is 18:00; a bad time falls back to it', () => {
  assert.equal(DEFAULT_AT, '18:00');
  for (const bad of [undefined, '', '25:00', '7:5', 'abc', null]) assert.equal(field(icsReminder({ at: bad, now: NOW }), 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20261219T180000');
  assert.ok(validTime('00:00') && validTime('23:59') && !validTime('24:00'));
});
test('the first day: today while the time is ahead in Jerusalem, tomorrow once it has passed', () => {
  assert.equal(field(icsReminder({ at: '10:01', now: NOW }), 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20261219T100100');
  assert.equal(field(icsReminder({ at: '10:00', now: NOW }), 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20261220T100000');
  assert.equal(field(icsReminder({ at: '09:00', now: NOW }), 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20261220T090000');
  // 22:30 UTC on 31 Dec is already 00:30 on 1 Jan in Jerusalem: the year turns over there
  assert.equal(field(icsReminder({ at: '08:00', now: new Date('2026-12-31T22:30:00Z') }), 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20270101T080000');
  const late = icsReminder({ at: '23:55', now: NOW });
  assert.equal(field(late, 'DTSTART;'), 'DTSTART;TZID=Asia/Jerusalem:20261219T235500');
  assert.equal(field(late, 'DTEND;'), 'DTEND;TZID=Asia/Jerusalem:20261220T001000', 'an event past midnight ends on the next date');
});
test('summer time rules for Israel are in the zone block', () => {
  const s = icsReminder({ now: NOW });
  assert.ok(lines(s).includes('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=FR;BYMONTHDAY=23,24,25,26,27,28,29'));
  assert.ok(lines(s).includes('RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU'));
});
test('escaping: backslash, semicolon, comma and line breaks in text values', () => {
  assert.equal(escapeText('a,b;c\\d\ne\r\nf'), 'a\\,b\;c\\\\d\\ne\\nf');
  const s = icsReminder({ lang: 'en', url: 'https://x.org/a?b=1;c=2,d', now: NOW }).replace(/\r\n /g, '');
  const d = lines(s).filter(l => l.startsWith('DESCRIPTION:'))[0];
  assert.ok(d.includes("Time for today's chess training."), 'the description text is there');
  assert.ok(d.includes('\\n'), 'the break between the sentence and the link is an escaped \\n');
  assert.ok(d.includes('b=1\;c=2\\,d'), 'the link in the description is escaped');
  assert.ok(lines(s).includes('URL:https://x.org/a?b=1;c=2,d'), 'the URL property is a URI, not escaped text');
});
test('the title and text are in his language', () => {
  assert.equal(field(icsReminder({ lang: 'en', now: NOW }), 'SUMMARY'), 'SUMMARY:Chess training');
  const he = icsReminder({ lang: 'he', url: 'https://x.org/', now: NOW });
  assert.equal(lines(he).find(l => l.startsWith('SUMMARY:')), 'SUMMARY:אימון שחמט');
  assert.ok(/[\u0590-\u05ff]/.test(reminderWords('he').desc));
  assert.equal(reminderWords('fr').title, 'Chess training');
});
test('long lines fold at 75 octets and never inside a Hebrew letter', () => {
  const he = icsReminder({ lang: 'he', url: 'https://example.org/a/very/long/path/that/goes/on/and/on/to/make/a/long/line#today', now: NOW });
  const enc = new TextEncoder();
  for (const l of he.split('\r\n')) assert.ok(enc.encode(l).length <= 75, 'line over 75 octets: ' + l);
  // unfolding (remove CRLF + one space) gives the original text back
  const unfolded = he.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('הגיע הזמן לאימון השחמט של היום. פותחים את האפליקציה:\\nhttps://example.org/a/very/long/path'));
  assert.ok(!unfolded.includes('\uFFFD'));
  assert.equal(fold('A'.repeat(200)).split('\r\n').length, 3);
});
test('the same event id every time, so a second import updates the first', () => {
  assert.equal(field(icsReminder({ now: NOW }), 'UID'), field(icsReminder({ now: new Date('2027-03-01T00:00:00Z'), at: '07:00' }), 'UID'));
});
