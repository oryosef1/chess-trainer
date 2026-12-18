// A daily reminder without a server (docs/specs/2026-12-19-new-users.md, section 2: web push needs a server, a calendar does not).
// Pure: builds an .ics text (RFC 5545) with one event that repeats every day at the time he picks, a link back to the app and a title in his
// language. The app offers it as a file download from a Blob (downloadIcs); nothing is sent anywhere.
export const DEFAULT_AT = '18:00';
export const TZ = 'Asia/Jerusalem';
export const UID = 'daily-reminder@chess-trainer';  // fixed, so adding it again updates the calendar's event instead of doubling it

export const validTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

// the words of the event, in his language (the app's strings are looked up on screen; a file is not on screen, so they live here)
const WORDS = {
  en: { title: 'Chess training', desc: "Time for today's chess training. Open the app:" },
  he: { title: 'אימון שחמט', desc: 'הגיע הזמן לאימון השחמט של היום. פותחים את האפליקציה:' },
};
export const reminderWords = lang => WORDS[lang === 'he' ? 'he' : 'en'];

// TEXT values: backslash, semicolon and comma are escaped and a line break is \n (RFC 5545 3.3.11)
export const escapeText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

// a content line is at most 75 octets: longer ones continue on the next line after one space. Never cuts inside a UTF-8 character.
export function fold(line) {
  const enc = new TextEncoder(), out = []; let cur = '', bytes = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

const p2 = n => String(n).padStart(2, '0');
const utcStamp = d => `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}${p2(d.getUTCSeconds())}Z`;
// the calendar date and clock time of `now` in the time zone
function zoned(now, tz) {
  const o = {}; for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now)) o[x.type] = x.value;
  return { y: +o.year, m: +o.month, d: +o.day, hm: o.hour + ':' + o.minute };
}
// the first occurrence: today when the time has not passed yet in the zone, else tomorrow
const ymd = d => `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}`;
function firstDay(now, tz, at) {
  const z = zoned(now, tz); return new Date(Date.UTC(z.y, z.m - 1, z.d + (z.hm >= at ? 1 : 0)));
}

// Israel's clock changes (since 2013): summer time from the Friday before the last Sunday of March, back on the last Sunday of October, both at 02:00.
// A calendar that does not know the zone name by itself reads these rules.
const JERUSALEM = [
  'BEGIN:VTIMEZONE', 'TZID:Asia/Jerusalem',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0300', 'TZNAME:IDT', 'DTSTART:20130329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=FR;BYMONTHDAY=23,24,25,26,27,28,29', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0200', 'TZNAME:IST', 'DTSTART:20131027T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

// -> the text of the .ics file (lines end with CRLF). at: 'HH:MM' (default 18:00); lang: 'en' | 'he'; url: the app's address (opens Today)
export function icsReminder({ at = DEFAULT_AT, lang = 'en', url = '', now = new Date(), tz = TZ, minutes = 15 } = {}) {
  if (!validTime(at)) at = DEFAULT_AT;
  const w = reminderWords(lang), hh = at.slice(0, 2), mm = at.slice(3), first = firstDay(now, tz, at), day = ymd(first);
  const endMin = +hh * 60 + +mm + minutes, endDay = endMin >= 1440 ? ymd(new Date(+first + 864e5)) : day; // an event that runs past midnight ends on the next date
  const end = p2(Math.floor(endMin / 60) % 24) + p2(endMin % 60);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chess trainer//Daily reminder//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...(tz === TZ ? JERUSALEM : []),
    'BEGIN:VEVENT', 'UID:' + UID, 'DTSTAMP:' + utcStamp(now),
    `DTSTART;TZID=${tz}:${day}T${hh}${mm}00`, `DTEND;TZID=${tz}:${endDay}T${end}00`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:' + escapeText(w.title),
    'DESCRIPTION:' + escapeText(url ? w.desc + '\n' + url : w.desc),
    ...(url ? ['URL:' + url] : []),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapeText(w.title), 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
export const icsName = () => 'chess-training-reminder.ics';

// hand the file to the browser (a Blob and a link: no request). -> true when the click was made
export function downloadIcs(text, doc = document, win = window) {
  try {
    const a = doc.createElement('a'); a.href = win.URL.createObjectURL(new win.Blob([text], { type: 'text/calendar;charset=utf-8' })); a.download = icsName();
    doc.body.appendChild(a); a.click(); win.setTimeout(() => { win.URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    return true;
  } catch (e) { return false; }
}
