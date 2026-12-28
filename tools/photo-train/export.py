"""Write the trained model as the app's weight file (js/photonet.js readNet) and, with --check, a small file of
inputs and outputs that tests/photo.test.mjs holds the JavaScript to.
  python export.py model.pt models/photo/squares-v1.bin --calib <data-prefix> [--check out.json]"""
import argparse
import base64
import json
import struct

import numpy as np
import torch

import common as C
from train import CHANNELS, Net, patches


def fold(net):
    """Batch norm folded into the convolution before it; weights quantised to int8, one scale per output."""
    layers = []
    for (i, o, pool), conv, norm in zip(CHANNELS, net.convs, net.norms):
        g = norm.weight / torch.sqrt(norm.running_var + norm.eps)
        w = conv.weight * g[:, None, None, None]
        b = norm.bias - norm.running_mean * g
        layers.append(({'t': 'c', 'i': i, 'o': o, 'p': int(pool)}, w.reshape(o, -1), b))
    layers.append(({'t': 'd', 'i': 384, 'o': 96, 'r': 1}, net.f1.weight, net.f1.bias))
    layers.append(({'t': 'd', 'i': 96, 'o': 13, 'r': 0}, net.f2.weight, net.f2.bias))
    out = []
    for head, w, b in layers:
        w = w.detach().cpu().numpy().astype(np.float32)
        scale = np.maximum(np.abs(w).max(axis=1), 1e-8) / 127
        q = np.clip(np.round(w / scale[:, None]), -127, 127).astype(np.int8)
        out.append((head, scale.astype(np.float32), b.detach().cpu().numpy().astype(np.float32), q))
    return out


def load_quantised(net, layers):
    """Put the rounded weights back into the torch model, so what is measured is what the app runs."""
    with torch.no_grad():
        for k, (head, scale, bias, q) in enumerate(layers):
            w = torch.from_numpy(q.astype(np.float32) * scale[:, None])
            b = torch.from_numpy(bias)
            if head['t'] == 'c':
                net.convs[k].weight.copy_(w.reshape(net.convs[k].weight.shape))
                n = net.norms[k]
                n.weight.fill_(1)
                n.bias.copy_(b)
                n.running_mean.zero_()
                n.running_var.fill_(1 - n.eps)
            else:
                f = net.f1 if head['o'] == 96 else net.f2
                f.weight.copy_(w)
                f.bias.copy_(b)


def write(path, layers, temperature, unsure):
    head = json.dumps({'layers': [h for h, *_ in layers], 'temperature': round(temperature, 3), 'unsure': unsure},
                      separators=(',', ':')).encode()
    out = bytearray(b'CTPQ' + struct.pack('<I', len(head)) + head)
    pad = lambda: out.extend(b'\0' * ((4 - len(out) % 4) % 4))
    pad()
    for _, scale, bias, q in layers:
        out.extend(scale.tobytes())
        out.extend(bias.tobytes())
        out.extend(q.tobytes())
        pad()
    open(path, 'wb').write(out)
    return len(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('model')
    ap.add_argument('out')
    ap.add_argument('--calib', help='boards the model did not train on, to set how sure "sure" is')
    ap.add_argument('--unsure', type=float, default=0.9)
    ap.add_argument('--check')
    a = ap.parse_args()
    net = Net()
    net.load_state_dict(torch.load(a.model, map_location='cpu'))
    net.eval()
    layers = fold(net)
    load_quantised(net, layers)
    temperature = 1.0
    if a.calib:
        X, Y = np.load(a.calib + '-x.npy'), np.load(a.calib + '-y.npy')
        with torch.no_grad():
            z = torch.cat([net(patches(torch.from_numpy(np.array(X[i:i + 16])))) for i in range(0, len(X), 16)])
        y = torch.from_numpy(Y.astype(np.int64)).reshape(-1)
        temps = [0.6 + 0.1 * i for i in range(30)]
        temperature = min(temps, key=lambda t: torch.nn.functional.cross_entropy(z / t, y).item())
    size = write(a.out, layers, temperature, a.unsure)
    print('wrote', a.out, size, 'bytes, temperature', round(temperature, 2))
    if a.check:
        rng = np.random.default_rng(7)
        cases = []
        # smooth blobs rather than noise, so that the file stays small and the values are of the usual size
        for _ in range(6):
            board = np.zeros((1, C.SIDE, C.SIDE, 3), np.uint8)
            small = rng.integers(0, 256, (16, 16, 3), dtype=np.uint8)
            tile = np.repeat(np.repeat(small, 2, 0), 2, 1)          # 32 x 32, one square's input
            board[0, :C.PATCH, :C.PATCH] = tile
            x = tile[:, :, ::-1].astype(np.float32).transpose(2, 0, 1) / 255
            mean, std = float(rng.uniform(0.3, 0.7)), float(rng.uniform(0.15, 0.3))
            x = (x - mean) / (std + 0.05)
            with torch.no_grad():
                z = net(torch.from_numpy(x.copy())[None])[0]
            cases.append({'rgb': base64.b64encode(small[:, :, ::-1].tobytes()).decode(), 'mean': mean, 'std': std,
                          'logits': [round(float(v), 4) for v in z]})
        json.dump({'cases': cases}, open(a.check, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
