"""Train the square reader.
  python train.py <data-prefix> <out.pt> [--epochs 12] [--val <data-prefix>]
Runs on the GPU when there is one (Apple MPS or CUDA)."""
import argparse
import math
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

import common as C

CHANNELS = [(3, 16, True), (16, 32, True), (32, 64, False), (64, 64, True), (64, 96, True)]
PATCH = C.CELL + 2 * C.EDGE   # 32


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.convs = nn.ModuleList(nn.Conv2d(i, o, 3, padding=1, bias=False) for i, o, _ in CHANNELS)
        self.norms = nn.ModuleList(nn.BatchNorm2d(o) for _, o, _ in CHANNELS)
        self.pool = [p for _, _, p in CHANNELS]
        self.f1 = nn.Linear(96 * 2 * 2, 96)
        self.drop = nn.Dropout(0.2)
        self.f2 = nn.Linear(96, 13)

    def forward(self, x):
        for conv, norm, pool in zip(self.convs, self.norms, self.pool):
            x = F.relu(norm(conv(x)))
            if pool:
                x = F.max_pool2d(x, 2)
        return self.f2(self.drop(F.relu(self.f1(x.flatten(1)))))


def patches(boards):
    """(B, 228, 228, 3) bytes -> (B * 64, 3, 32, 32), normalised by each board's own light (js/photonet.js does the same)."""
    x = boards.permute(0, 3, 1, 2).float() / 255          # channel order: B G R
    lum = 0.114 * x[:, 0] + 0.587 * x[:, 1] + 0.299 * x[:, 2]
    mid = lum[:, C.EDGE:C.EDGE + 8 * C.CELL, C.EDGE:C.EDGE + 8 * C.CELL]
    mean = mid.mean(dim=(1, 2))[:, None, None, None]
    std = mid.std(dim=(1, 2), correction=0)[:, None, None, None]
    x = x.flip(1)                                          # the model reads R G B
    x = (x - mean) / (std + 0.05)
    p = x.unfold(2, PATCH, C.CELL).unfold(3, PATCH, C.CELL)   # B, 3, 8, 8, 32, 32
    return p.permute(0, 2, 3, 1, 4, 5).reshape(-1, 3, PATCH, PATCH)


def augment(p):
    n, dev = p.shape[0], p.device
    r = lambda lo, hi, *s: torch.rand(*s, device=dev) * (hi - lo) + lo
    theta = torch.zeros(n, 2, 3, device=dev)
    theta[:, 0, 0] = r(0.93, 1.08, n)
    theta[:, 1, 1] = r(0.93, 1.08, n)
    theta[:, 0, 1] = r(-0.04, 0.04, n)
    theta[:, 1, 0] = r(-0.04, 0.04, n)
    theta[:, :, 2] = r(-0.09, 0.09, n, 2)
    g = F.affine_grid(theta, list(p.shape), align_corners=False)
    p = F.grid_sample(p, g, padding_mode='border', align_corners=False)
    p = p * r(0.8, 1.2, n, 1, 1, 1) * r(0.92, 1.08, n, 3, 1, 1) + r(-0.2, 0.2, n, 1, 1, 1)
    # a slope of light across one square
    ramp = torch.linspace(-0.5, 0.5, PATCH, device=dev)
    p = p + r(-0.25, 0.25, n, 1, 1, 1) * ramp[None, None, None, :] + r(-0.25, 0.25, n, 1, 1, 1) * ramp[None, None, :, None]
    # other colours: channels swapped or greyed for a share of the squares
    perm = torch.rand(n, device=dev) < 0.12
    p = torch.where(perm[:, None, None, None], p[:, [2, 0, 1]], p)
    grey = torch.rand(n, device=dev) < 0.1
    p = torch.where(grey[:, None, None, None], p.mean(dim=1, keepdim=True).expand_as(p), p)
    return p + torch.randn_like(p) * r(0, 0.12, n, 1, 1, 1)


@torch.no_grad()
def evaluate(net, X, Y, dev):
    net.eval()
    ok = tot = boards = 0
    for i in range(0, len(X), 16):
        logits = net(patches(torch.from_numpy(np.array(X[i:i + 16])).to(dev)))
        y = torch.from_numpy(Y[i:i + 16].astype(np.int64)).to(dev).reshape(-1)
        hit = (logits.argmax(1) == y).reshape(-1, 64)
        ok += hit.sum().item()
        tot += hit.numel()
        boards += hit.all(1).sum().item()
    return ok / tot, boards / len(X)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('data')
    ap.add_argument('out')
    ap.add_argument('--epochs', type=int, default=12)
    ap.add_argument('--val')
    ap.add_argument('--from', dest='start')
    a = ap.parse_args()
    torch.set_num_threads(3)
    torch.manual_seed(1)
    dev = 'mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu'
    X = np.load(a.data + '-x.npy')
    Y = np.load(a.data + '-y.npy')
    V = (np.load(a.val + '-x.npy'), np.load(a.val + '-y.npy')) if a.val else None
    net = Net().to(dev)
    if a.start:
        net.load_state_dict(torch.load(a.start, map_location=dev))
    ema = {k: v.clone() for k, v in net.state_dict().items()}
    print('parameters', sum(p.numel() for p in net.parameters()), 'on', dev, flush=True)
    boards, mini = 64, 512
    steps = a.epochs * (len(X) // boards) * (boards * 64 // mini)
    opt = torch.optim.AdamW(net.parameters(), lr=1e-3, weight_decay=0.03)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, total_steps=steps, pct_start=0.08, div_factor=8, final_div_factor=200)
    rng = np.random.default_rng(1)
    for epoch in range(a.epochs):
        t = time.time()
        order = rng.permutation(len(X))
        net.train()
        total = torch.zeros((), device=dev)
        count = 0
        for i in range(len(X) // boards):
            idx = np.sort(order[i * boards:(i + 1) * boards])
            p = patches(torch.from_numpy(X[idx]).to(dev))
            y = torch.from_numpy(Y[idx].astype(np.int64)).to(dev).reshape(-1)
            mix = torch.randperm(p.shape[0], device=dev)
            for chunk in mix.split(mini):
                loss = F.cross_entropy(net(augment(p[chunk])), y[chunk], label_smoothing=0.02)
                opt.zero_grad(set_to_none=True)
                loss.backward()
                opt.step()
                sched.step()
                total += loss.detach()
                count += 1
            if i % 4 == 0:
                with torch.no_grad():
                    for k, v in net.state_dict().items():
                        if v.dtype.is_floating_point:
                            ema[k].mul_(0.97).add_(v, alpha=0.03)
                        else:
                            ema[k].copy_(v)
        msg = f'epoch {epoch + 1} loss {total.item() / count:.4f} {time.time() - t:.0f}s'
        if V:
            keep = {k: v.clone() for k, v in net.state_dict().items()}
            net.load_state_dict(ema)
            sq, bd = evaluate(net, *V, dev)
            msg += f' val squares {sq:.5f} boards {bd:.3f}'
            net.load_state_dict(keep)
        print(msg, flush=True)
        torch.save(ema, a.out)


if __name__ == '__main__':
    main()
