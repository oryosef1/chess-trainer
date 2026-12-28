"""Train the square reader.
  python train.py <data-prefix>[,<data-prefix>...] <out.pt> [--epochs 12] [--val <data-prefix>] [--from model.pt]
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
LOOK = 32   # how much of what the other squares say each square takes in
PATCH = C.CELL + 2 * C.EDGE   # 32


class Net(nn.Module):
    """Each square on its own (convs, f1), then one look across the board (q, k, v): whether a piece is White's or
    Black's shows best against the other pieces in the same picture."""

    def __init__(self):
        super().__init__()
        self.convs = nn.ModuleList(nn.Conv2d(i, o, 3, padding=1, bias=False) for i, o, _ in CHANNELS)
        self.norms = nn.ModuleList(nn.BatchNorm2d(o) for _, o, _ in CHANNELS)
        self.pool = [p for _, _, p in CHANNELS]
        self.f1 = nn.Linear(96 * 2 * 2, 96)
        self.q = nn.Linear(96, LOOK)
        self.k = nn.Linear(96, LOOK)
        self.v = nn.Linear(96, LOOK)
        self.m = nn.Linear(96 + LOOK, 96)
        self.drop = nn.Dropout(0.2)
        self.f2 = nn.Linear(96, 13)
        with torch.no_grad():   # starts as if the other squares said nothing
            self.m.weight.zero_()
            self.m.weight[:, :96] = torch.eye(96)
            self.m.bias.zero_()

    def forward(self, x):
        """x: whole boards, 64 squares each, in order."""
        for conv, norm, pool in zip(self.convs, self.norms, self.pool):
            x = F.relu(norm(conv(x)))
            if pool:
                x = F.max_pool2d(x, 2)
        e = F.relu(self.f1(x.flatten(1))).reshape(-1, 64, 96)
        look = torch.softmax(self.q(e) @ self.k(e).transpose(1, 2) / math.sqrt(LOOK), dim=2) @ self.v(e)
        h = F.relu(self.m(torch.cat([e, look], dim=2)))
        return self.f2(self.drop(h)).reshape(-1, 13)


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


def augment_boards(boards):
    """What changes a whole picture alike: the screen's or the camera's colours."""
    n, dev = boards.shape[0], boards.device
    r = lambda lo, hi, *s: torch.rand(*s, device=dev) * (hi - lo) + lo
    x = boards.float() / 255
    x = x ** torch.exp(r(-0.5, 0.45, n, 1, 1, 1))
    lift = r(0, 0.25, n, 1, 1, 1) * (torch.rand(n, 1, 1, 1, device=dev) < 0.3)
    x = lift + x * (1 - lift)
    x = x * r(0.85, 1.15, n, 1, 1, 3)
    perm = torch.rand(n, device=dev) < 0.12
    x = torch.where(perm[:, None, None, None], x[..., [2, 0, 1]], x)
    grey = torch.rand(n, device=dev) < 0.12
    x = torch.where(grey[:, None, None, None], x.mean(dim=3, keepdim=True).expand_as(x), x)
    return x.clamp(0, 1) * 255


def augment(p):
    """What differs from square to square: the grid's error, the shape, a slope of light, noise."""
    n, dev = p.shape[0], p.device
    r = lambda lo, hi, *s: torch.rand(*s, device=dev) * (hi - lo) + lo
    theta = torch.zeros(n, 2, 3, device=dev)
    theta[:, 0, 0] = r(0.92, 1.09, n)
    theta[:, 1, 1] = r(0.92, 1.09, n)
    theta[:, 0, 1] = r(-0.06, 0.06, n)
    theta[:, 1, 0] = r(-0.06, 0.06, n)
    theta[:, :, 2] = r(-0.09, 0.09, n, 2)
    g = F.affine_grid(theta, list(p.shape), align_corners=False)
    bend = F.interpolate(r(-1, 1, n, 2, 5, 5), size=(PATCH, PATCH), mode='bilinear', align_corners=True)
    g = g + bend.permute(0, 2, 3, 1) * r(0, 0.11, n, 1, 1, 1)     # shapes a set of its own would have
    p = F.grid_sample(p, g, padding_mode='border', align_corners=False)
    p = p * r(0.9, 1.1, n, 1, 1, 1) + r(-0.1, 0.1, n, 1, 1, 1)
    ramp = torch.linspace(-0.5, 0.5, PATCH, device=dev)
    p = p + r(-0.2, 0.2, n, 1, 1, 1) * ramp[None, None, None, :] + r(-0.2, 0.2, n, 1, 1, 1) * ramp[None, None, :, None]
    return p + torch.randn_like(p) * r(0, 0.12, n, 1, 1, 1)


class Parts:
    """Several data files read as one."""

    def __init__(self, parts):
        self.parts = parts
        self.ends = np.cumsum([len(p) for p in parts])

    def __len__(self):
        return int(self.ends[-1])

    def __getitem__(self, idx):
        """idx: sorted indexes."""
        out, start = [], 0
        for part, end in zip(self.parts, self.ends):
            here = idx[(idx >= start) & (idx < end)] - start
            if len(here):
                out.append(np.array(part[here]))
            start = end
        return np.concatenate(out)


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
    ap.add_argument('--lr', type=float, default=4e-3)
    a = ap.parse_args()
    torch.set_num_threads(3)
    torch.manual_seed(1)
    dev = 'mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu'
    X = Parts([np.load(d + '-x.npy', mmap_mode='r') for d in a.data.split(',')])   # (gigabytes: read as they are used)
    Y = np.concatenate([np.load(d + '-y.npy') for d in a.data.split(',')])
    V = (np.load(a.val + '-x.npy'), np.load(a.val + '-y.npy')) if a.val else None
    net = Net().to(dev)
    if a.start:
        net.load_state_dict(torch.load(a.start, map_location=dev), strict=False)
    ema = {k: v.clone() for k, v in net.state_dict().items()}
    print('parameters', sum(p.numel() for p in net.parameters()), 'on', dev, flush=True)
    boards, mini = 64, 8        # boards read at a time, boards in one step
    steps = a.epochs * (len(X) // boards) * (boards // mini)
    opt = torch.optim.AdamW(net.parameters(), lr=1e-3, weight_decay=0.03)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, a.lr, total_steps=steps, pct_start=0.08, div_factor=8, final_div_factor=200)
    rng = np.random.default_rng(1)
    for epoch in range(a.epochs):
        t = time.time()
        order = rng.permutation(len(X))
        net.train()
        total = torch.zeros((), device=dev)
        count = 0
        for i in range(len(X) // boards):
            idx = np.sort(order[i * boards:(i + 1) * boards])
            b = torch.from_numpy(X[idx]).to(dev)
            y = torch.from_numpy(Y[idx].astype(np.int64)).to(dev)
            for chunk in torch.randperm(boards, device=dev).split(mini):
                p = augment(patches(augment_boards(b[chunk])))
                loss = F.cross_entropy(net(p), y[chunk].reshape(-1), label_smoothing=0.02)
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
