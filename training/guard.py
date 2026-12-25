"""Fit the "is this a microscope slide?" guard: a logistic regression on the model's own pooled features.

Positives are H&E slides from training patients. Negatives are everyday and skin-like photos: bundled sample images
(scikit-image, scikit-learn) varied by crop, rotation, colour and skin-tone tint, plus synthetic skin. Images are scored
exactly as the website does it (five crops through the fp16 ONNX model, features averaged).

How well it generalises to photos it has never seen is measured by holding out each source photo in turn.
Writes guard.json (bias, threshold, results) and guard.bin (float32: feature mean, feature std, weights).
"""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from sklearn.linear_model import LogisticRegression

import train

SKIN = [(224, 172, 150), (198, 134, 110), (141, 85, 60), (240, 200, 180), (170, 110, 90), (255, 220, 200)]


def crops(img: Image.Image, size: int) -> np.ndarray:
    s = size * 1.25 / min(img.size)
    img = img.resize((max(size, round(img.width * s)), max(size, round(img.height * s))), Image.BILINEAR)
    a = np.asarray(img, dtype=np.float32) / 255
    h, w = a.shape[:2]
    boxes = [((w - size) // 2, (h - size) // 2), (0, 0), (w - size, 0), (0, h - size), (w - size, h - size)]
    x = np.stack([a[y:y + size, x0:x0 + size] for x0, y in boxes])
    return ((x - train.MEAN) / train.STD).transpose(0, 3, 1, 2).astype(np.float32)


def features(sess, images, size):
    out = []
    for img in images:
        _, _, f = sess.run(None, {"input": crops(img.convert("RGB"), size)})
        out.append(f.mean(0))
    return np.stack(out)


def source_photos():
    import skimage.data as d
    from sklearn.datasets import load_sample_images
    names = ["astronaut", "brick", "camera", "cat", "cell", "chelsea", "clock", "coffee", "coins", "grass", "gravel",
             "horse", "immunohistochemistry", "logo", "moon", "page", "rocket", "text", "binary_blobs", "checkerboard",
             "shepp_logan_phantom"]
    out = []
    for n in names:
        a = getattr(d, n)()
        if a.dtype == bool:
            a = a.astype(np.uint8) * 255
        img = Image.fromarray(a)
        out.append((n, img.convert("RGB")))
    for i, a in enumerate(load_sample_images().images):
        out.append((f"sklearn{i}", Image.fromarray(a)))
    return out


def vary(img: Image.Image, rng: random.Random, n: int):
    """Crops, flips, rotations, colour changes and skin-tone tints of one photo."""
    out = []
    for _ in range(n):
        w, h = img.size
        s = rng.uniform(0.35, 1.0)
        cw, ch = max(64, int(w * s)), max(64, int(h * s))
        x, y = rng.randint(0, w - cw), rng.randint(0, h - ch)
        v = img.crop((x, y, x + cw, y + ch))
        if rng.random() < 0.5:
            v = ImageOps.mirror(v)
        v = v.rotate(rng.choice([0, 90, 180, 270]), expand=True)
        v = ImageEnhance.Color(v).enhance(rng.uniform(0.5, 1.6))
        v = ImageEnhance.Brightness(v).enhance(rng.uniform(0.7, 1.3))
        if rng.random() < 0.5:  # warm, skin-coloured light, as in a photo of the body
            tone = Image.new("RGB", v.size, rng.choice(SKIN))
            v = Image.blend(v, Image.composite(tone, v, v.convert("L")), rng.uniform(0.3, 0.7))
        if rng.random() < 0.3:
            v = v.filter(ImageFilter.GaussianBlur(rng.uniform(0.5, 2.5)))
        out.append(v)
    return out


def synthetic_skin(n, seed=0):
    """Skin-toned surfaces with lighting, shadows, blobs, blur and noise."""
    rng = np.random.default_rng(seed)
    imgs = []
    for k in range(n):
        h, w = 480, 640
        base = np.array(SKIN[k % len(SKIN)], dtype=np.float32) * rng.uniform(0.85, 1.1)
        yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
        light = 0.6 + 0.55 * np.exp(-(((xx - rng.uniform(.1, .9)) ** 2 + (yy - rng.uniform(.1, .9)) ** 2) / rng.uniform(.04, .4)))
        a = base[None, None] * light[..., None] + rng.normal(0, rng.uniform(2, 10), (h, w, 3))
        if rng.random() < 0.4:
            m = xx > rng.uniform(.4, .95)
            a[m] = a[m] * rng.uniform(0.1, 0.5)
        for _ in range(rng.integers(0, 5)):
            cy, cx, r = rng.uniform(.1, .9), rng.uniform(.1, .9), rng.uniform(.02, .15)
            a[((yy - cy) ** 2 + (xx - cx) ** 2) < r ** 2] *= rng.uniform(.45, .85)
        imgs.append(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rng.uniform(0, 4))))
    return imgs


def fit(X, y):
    mu, sd = X.mean(0), X.std(0) + 1e-6
    clf = LogisticRegression(C=0.05, class_weight="balanced", max_iter=3000).fit((X - mu) / sd, y)
    return mu, sd, clf.coef_[0], float(clf.intercept_[0])


def prob(model, X):
    mu, sd, w, b = model
    return 1 / (1 + np.exp(-(((X - mu) / sd) @ w + b)))  # probability that it is NOT a slide


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="../models/efficientnet_b0_224")
    ap.add_argument("--data", default="../data/BreaKHis_v1")
    ap.add_argument("--n", type=int, default=2400)
    ap.add_argument("--per-photo", type=int, default=40)
    a = ap.parse_args()
    run = Path(a.model)
    size = json.load(open(run / "preprocess.json"))["input"][2]
    split = json.load(open(run / "split.json"))["split"]
    sess = ort.InferenceSession(str(run / "model.onnx"), providers=["CPUExecutionProvider"])
    cache = run / "guard_features.npz"
    if cache.exists():
        z = np.load(cache, allow_pickle=True)
        ftr, fte, fneg, groups = z["ftr"], z["fte"], z["fneg"], list(z["groups"])
    else:
        rows = train.index(Path(a.data))
        random.seed(0)
        tr = random.sample([r for r in rows if split[r["patient"]] != "test"], a.n)
        te = [r for r in rows if split[r["patient"]] == "test"][::3]
        load = lambda rs: (Image.open(r["path"]) for r in rs)  # noqa: E731
        print("slide features: train", len(tr), "held-out", len(te)); sys.stdout.flush()
        ftr, fte = features(sess, load(tr), size), features(sess, load(te), size)
        rng = random.Random(1)
        neg, groups = [], []
        for name, img in source_photos():
            v = vary(img, rng, a.per_photo)
            neg += v; groups += [name] * len(v)
        skin = synthetic_skin(200)
        neg += skin; groups += [f"skin{i // 20}" for i in range(len(skin))]
        print("photo features:", len(neg)); sys.stdout.flush()
        fneg = features(sess, neg, size)
        np.savez(cache, ftr=ftr, fte=fte, fneg=fneg, groups=np.array(groups))
    groups = np.array(groups)

    # Generalisation: hold out each source photo (and each group of synthetic skin) in turn.
    blocked_unseen, worst = [], []
    for g in sorted(set(groups)):
        keep = groups != g
        m = fit(np.vstack([ftr, fneg[keep]]), np.r_[np.zeros(len(ftr)), np.ones(keep.sum())])
        thr_g = float(np.percentile(prob(m, fte), 99.5))
        r = float((prob(m, fneg[~keep]) > thr_g).mean())
        blocked_unseen.append(r)
        if r < 0.9:
            worst.append((g, round(r, 2)))
    print(f"unseen photos blocked (held out one source at a time): {np.mean(blocked_unseen):.1%}; weakest: {worst}")

    model = fit(np.vstack([ftr, fneg]), np.r_[np.zeros(len(ftr)), np.ones(len(fneg))])
    held = prob(model, fte)
    threshold = float(max(0.5, np.percentile(held, 99.5)))
    print(f"held-out slides wrongly blocked: {(held > threshold).mean():.2%} (threshold {threshold:.3f})")
    print(f"training photos blocked: {(prob(model, fneg) > threshold).mean():.1%}")

    mu, sd, w, b = model
    np.concatenate([mu, sd, w]).astype("<f4").tofile(run / "guard.bin")
    json.dump({"dim": int(len(mu)), "bias": b, "threshold": threshold,
               "held_out_slides_blocked": float((held > threshold).mean()),
               "unseen_photos_blocked": float(np.mean(blocked_unseen))},
              open(run / "guard.json", "w"), indent=1)
    print("guard.bin", (run / "guard.bin").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
