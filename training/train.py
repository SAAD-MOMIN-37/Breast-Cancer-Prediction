"""Train a tumour-type classifier on BreakHis histopathology images.

Split is by patient, so no patient's images are in more than one of train / validation / test.
Outputs (in --out):
  model.pt          best weights (by validation patient-level balanced accuracy)
  split.json        which patient went where
  report.json       held-out test metrics: image-level and patient-level, per class, confusion matrices
  colour_stats.json mean/std of simple colour statistics of training images (used to flag non-H&E uploads)
"""

from __future__ import annotations

import argparse
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import timm
import torch
import torch.nn as nn
from PIL import Image
from sklearn.metrics import balanced_accuracy_score, confusion_matrix, f1_score, roc_auc_score
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
from torchvision import transforms as T
from tqdm import tqdm

CLASSES = [
    "adenosis", "fibroadenoma", "phyllodes_tumor", "tubular_adenoma",          # benign
    "ductal_carcinoma", "lobular_carcinoma", "mucinous_carcinoma", "papillary_carcinoma",  # malignant
]
MALIGNANT = set(range(4, 8))
MEAN, STD = (0.485, 0.456, 0.406), (0.229, 0.224, 0.225)
SIZE = 224


def index(root: Path):
    rows = []
    for p in root.rglob("*.png"):
        parts = p.parts
        cls = next((c for c in CLASSES if c in parts), None)
        m = re.search(r"SOB_[BM]_[A-Z]+-(\d+-\d+[A-Z]*)-(\d+)-\d+\.png$", p.name)
        if cls is None or m is None:
            continue
        rows.append({"path": str(p), "cls": CLASSES.index(cls), "patient": m.group(1), "mag": int(m.group(2))})
    return rows


def patient_split(rows, seed: int):
    """Per class, put ~20% of patients in test and ~12% in validation (at least one each)."""
    by_cls = defaultdict(set)
    for r in rows:
        by_cls[r["cls"]].add(r["patient"])
    rng = random.Random(seed)
    split = {}
    for c, pats in sorted(by_cls.items()):
        pats = sorted(pats)
        rng.shuffle(pats)
        n_test = max(1, round(len(pats) * 0.2))
        n_val = max(1, round(len(pats) * 0.12))
        for k, p in enumerate(pats):
            split[p] = "test" if k < n_test else "val" if k < n_test + n_val else "train"
    return split


class Images(Dataset):
    def __init__(self, rows, tf):
        self.rows, self.tf = rows, tf

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        r = self.rows[i]
        img = Image.open(r["path"]).convert("RGB")
        return self.tf(img), r["cls"]


def transforms():
    train = T.Compose([
        T.Resize(round(SIZE * 300 / 224)),
        T.RandomResizedCrop(SIZE, scale=(0.25, 1.0), ratio=(0.75, 1.33)),
        T.RandomHorizontalFlip(), T.RandomVerticalFlip(), T.RandomApply([T.RandomRotation((90, 90))], p=0.5),
        T.ColorJitter(0.25, 0.25, 0.2, 0.04),  # stain and scanner variation
        T.ToTensor(), T.Normalize(MEAN, STD),
    ])
    test = T.Compose([T.Resize(SIZE), T.CenterCrop(SIZE), T.ToTensor(), T.Normalize(MEAN, STD)])
    return train, test


def five_crops(img: Image.Image):
    """The same crops the website uses: centre plus four corners of the image resized to height SIZE*1.25."""
    tf = T.Compose([T.ToTensor(), T.Normalize(MEAN, STD)])
    w, h = img.size
    s = SIZE * 1.25 / min(w, h)
    img = img.resize((round(w * s), round(h * s)), Image.BILINEAR)
    w, h = img.size
    boxes = [((w - SIZE) // 2, (h - SIZE) // 2), (0, 0), (w - SIZE, 0), (0, h - SIZE), (w - SIZE, h - SIZE)]
    return torch.stack([tf(img.crop((x, y, x + SIZE, y + SIZE))) for x, y in boxes])


@torch.no_grad()
def evaluate(model, rows, device, tta=True):
    model.eval()
    _, test_tf = transforms()
    probs = []
    for r in tqdm(rows, desc="eval", leave=False):
        img = Image.open(r["path"]).convert("RGB")
        x = five_crops(img) if tta else test_tf(img)[None]
        with torch.autocast("cuda", dtype=torch.float16):
            p = model(x.to(device)).float().softmax(1).mean(0)
        probs.append(p.cpu().numpy())
    return np.stack(probs)


def metrics(rows, probs):
    y = np.array([r["cls"] for r in rows])
    pred = probs.argmax(1)
    pm = probs[:, 4:].sum(1)
    yb = np.isin(y, list(MALIGNANT)).astype(int)
    out = {
        "images": len(rows),
        "patients": len({r["patient"] for r in rows}),
        "type_accuracy": float((pred == y).mean()),
        "type_balanced_accuracy": float(balanced_accuracy_score(y, pred)),
        "type_macro_f1": float(f1_score(y, pred, average="macro")),
        "binary_accuracy": float(((pm > 0.5) == yb).mean()),
        "binary_balanced_accuracy": float(balanced_accuracy_score(yb, pm > 0.5)),
        "sensitivity": float(((pm > 0.5) & (yb == 1)).sum() / max(1, yb.sum())),
        "specificity": float(((pm <= 0.5) & (yb == 0)).sum() / max(1, (1 - yb).sum())),
        "binary_auc": float(roc_auc_score(yb, pm)) if len(set(yb)) > 1 else None,
        "type_confusion": confusion_matrix(y, pred, labels=list(range(8))).tolist(),
        "binary_confusion": confusion_matrix(yb, (pm > 0.5).astype(int), labels=[0, 1]).tolist(),
        "by_magnification": {},
    }
    for mag in (40, 100, 200, 400):
        k = np.array([r["mag"] == mag for r in rows])
        if k.any():
            out["by_magnification"][str(mag)] = {
                "binary_accuracy": float(((pm[k] > 0.5) == yb[k]).mean()),
                "type_accuracy": float((pred[k] == y[k]).mean()),
            }
    # Patient level: average the probabilities of all of a patient's images.
    pats = defaultdict(list)
    for r, p in zip(rows, probs):
        pats[r["patient"]].append((r["cls"], p))
    py = np.array([v[0][0] for v in pats.values()])
    pp = np.stack([np.mean([p for _, p in v], 0) for v in pats.values()])
    out["patient_type_accuracy"] = float((pp.argmax(1) == py).mean())
    out["patient_binary_accuracy"] = float(((pp[:, 4:].sum(1) > 0.5) == np.isin(py, list(MALIGNANT))).mean())
    out["patient_type_balanced_accuracy"] = float(balanced_accuracy_score(py, pp.argmax(1)))
    return out


def colour_stats(rows, n=600, seed=0):
    """Mean RGB, saturation and the share of near-white pixels, over a sample of training images."""
    rng = random.Random(seed)
    feats = []
    for r in rng.sample(rows, min(n, len(rows))):
        a = np.asarray(Image.open(r["path"]).convert("RGB").resize((128, 84)), dtype=np.float32) / 255
        mx, mn = a.max(2), a.min(2)
        sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
        feats.append([*a.reshape(-1, 3).mean(0), sat.mean(), (a.min(2) > 0.85).mean(), a[..., 0].mean() - a[..., 1].mean()])
    f = np.array(feats)
    return {"names": ["r", "g", "b", "saturation", "white", "red_minus_green"], "mean": f.mean(0).tolist(), "std": f.std(0).tolist(),
            "train_scores_p99": None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="data/BreaKHis_v1")
    ap.add_argument("--out", default="run")
    ap.add_argument("--arch", default="efficientnet_b0.ra_in1k")
    ap.add_argument("--epochs", type=int, default=18)
    ap.add_argument("--bs", type=int, default=48)
    ap.add_argument("--lr", type=float, default=6e-4)
    ap.add_argument("--seed", type=int, default=37)
    ap.add_argument("--size", type=int, default=224)
    ap.add_argument("--trainval", action="store_true", help="train on train+val for a fixed number of epochs, keep the last weights")
    a = ap.parse_args()
    global SIZE
    SIZE = a.size
    torch.manual_seed(a.seed); random.seed(a.seed); np.random.seed(a.seed)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)

    rows = index(Path(a.root))
    split = patient_split(rows, a.seed)
    parts = {s: [r for r in rows if split[r["patient"]] == s] for s in ("train", "val", "test")}
    if a.trainval:
        parts["train"] = parts["train"] + parts["val"]
    print({s: (len(v), len({r['patient'] for r in v})) for s, v in parts.items()})
    print("train classes", sorted(Counter(r["cls"] for r in parts["train"]).items()))
    json.dump({"split": split, "classes": CLASSES}, open(out / "split.json", "w"), indent=1)

    device = "cuda"
    model = timm.create_model(a.arch, pretrained=True, num_classes=len(CLASSES), drop_rate=0.3, drop_path_rate=0.1).to(device)
    train_tf, _ = transforms()
    counts = Counter(r["cls"] for r in parts["train"])
    weights = [1.0 / counts[r["cls"]] for r in parts["train"]]
    sampler = WeightedRandomSampler(weights, num_samples=len(weights), replacement=True)
    dl = DataLoader(Images(parts["train"], train_tf), batch_size=a.bs, sampler=sampler, num_workers=6, pin_memory=True, persistent_workers=True)
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.05)
    steps = a.epochs * len(dl)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=a.lr, total_steps=steps, pct_start=0.12)
    scaler = torch.amp.GradScaler()
    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.1)

    best, history = -1.0, []
    for ep in range(a.epochs):
        model.train()
        tot = n = 0
        for x, y in tqdm(dl, desc=f"epoch {ep + 1}/{a.epochs}", leave=False):
            x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
            with torch.autocast("cuda", dtype=torch.float16):
                loss = loss_fn(model(x), y)
            opt.zero_grad(set_to_none=True)
            scaler.scale(loss).backward()
            scaler.step(opt); scaler.update(); sched.step()
            tot += loss.item() * len(y); n += len(y)
        vm = metrics(parts["val"], evaluate(model, parts["val"], device, tta=False))
        score = vm["patient_type_balanced_accuracy"] + vm["type_balanced_accuracy"] + vm["binary_balanced_accuracy"]
        history.append({"epoch": ep + 1, "loss": tot / n, **{k: vm[k] for k in ("type_balanced_accuracy", "binary_balanced_accuracy", "patient_type_accuracy")}})
        print(json.dumps(history[-1]))
        if a.trainval or score > best:
            best = score
            torch.save(model.state_dict(), out / "model.pt")

    model.load_state_dict(torch.load(out / "model.pt", map_location=device))
    tm = metrics(parts["test"], evaluate(model, parts["test"], device, tta=True))
    report = {"arch": a.arch, "size": SIZE, "trainval": a.trainval, "classes": CLASSES, "split_counts": {s: {"images": len(v), "patients": len({r['patient'] for r in v})} for s, v in parts.items()},
              "test": tm, "history": history}
    json.dump(report, open(out / "report.json", "w"), indent=1)
    json.dump(colour_stats(parts["train"]), open(out / "colour_stats.json", "w"), indent=1)
    print(json.dumps({k: v for k, v in tm.items() if not isinstance(v, (list, dict))}, indent=1))


if __name__ == "__main__":
    main()
