"""Write the trained model as the app's weight file (js/photonet.js readNet) and, with --check, a small file of
inputs and outputs that tests/photo.test.mjs holds the JavaScript to.
  python export.py model.pt models/photo/squares-v1.bin --calib <data-prefix> [--check out.json]"""
import argparse
import base64
import json
import struct

import numpy as np
import torch

from train import CHANNELS, PATCH, Net, patches


def fold(net):
    """The layers in the order the app runs them: (head, module, batch norm or None). Batch norm is folded into the
    convolution before it; weights are quantised to int8, one scale per output."""
    plan = [({'t': 'c', 'i': i, 'o': o, 'p': int(pool)}, conv, norm) for (i, o, pool), conv, norm in zip(CHANNELS, net.convs, net.norms)]
    plan += [({'t': t, 'i': m.in_features, 'o': m.out_features, 'r': r}, m, None)
             for t, m, r in (('d', net.f1, 1), ('q', net.q, 0), ('k', net.k, 0), ('v', net.v, 0), ('d', net.m, 1), ('d', net.f2, 0))]
    out = []
    for head, module, norm in plan:
        w, b = module.weight, module.bias
        if norm is not None:
            g = norm.weight / torch.sqrt(norm.running_var + norm.eps)
            w = (w * g[:, None, None, None]).reshape(head['o'], -1)
            b = norm.bias - norm.running_mean * g
        w = w.detach().cpu().numpy().astype(np.float32)
        scale = np.maximum(np.abs(w).max(axis=1), 1e-8) / 127
        q = np.clip(np.round(w / scale[:, None]), -127, 127).astype(np.int8)
        out.append((head, module, norm, scale.astype(np.float32), b.detach().cpu().numpy().astype(np.float32), q))
    return out


def load_quantised(layers):
    """Put the rounded weights back into the torch model, so what is measured is what the app runs."""
    with torch.no_grad():
        for head, module, norm, scale, bias, q in layers:
            module.weight.copy_(torch.from_numpy(q.astype(np.float32) * scale[:, None]).reshape(module.weight.shape))
            if norm is None:
                module.bias.copy_(torch.from_numpy(bias))
            else:
                norm.weight.fill_(1)
                norm.bias.copy_(torch.from_numpy(bias))
                norm.running_mean.zero_()
                norm.running_var.fill_(1 - norm.eps)


def write(path, layers, temperature, unsure):
    head = json.dumps({'layers': [h for h, *_ in layers], 'temperature': round(temperature, 3), 'unsure': unsure},
                      separators=(',', ':')).encode()
    out = bytearray(b'CTPQ' + struct.pack('<I', len(head)) + head)
    pad = lambda: out.extend(b'\0' * ((4 - len(out) % 4) % 4))
    pad()
    for *_, scale, bias, q in layers:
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
    ap.add_argument('--unsure', type=float, default=0.99)
    ap.add_argument('--check')
    a = ap.parse_args()
    net = Net()
    net.load_state_dict(torch.load(a.model, map_location='cpu'))
    net.eval()
    layers = fold(net)
    load_quantised(layers)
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
        # one made-up "board": 64 blocky squares (small, so that the file stays small)
        rng = np.random.default_rng(7)
        squares, inputs = [], []
        for _ in range(64):
            small = rng.integers(0, 256, (8, 8, 3), dtype=np.uint8)     # R G B
            tile = np.repeat(np.repeat(small, PATCH // 8, 0), PATCH // 8, 1)
            x = tile.astype(np.float32).transpose(2, 0, 1) / 255
            mean, std = float(rng.uniform(0.3, 0.7)), float(rng.uniform(0.15, 0.3))
            inputs.append(torch.from_numpy((x - mean) / (std + 0.05)))
            squares.append({'rgb': base64.b64encode(small.tobytes()).decode(), 'mean': mean, 'std': std})
        with torch.no_grad():
            z = net(torch.stack(inputs))
        for sq, row in zip(squares, z):
            sq['logits'] = [round(float(v), 3) for v in row]
        json.dump({'squares': squares}, open(a.check, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
