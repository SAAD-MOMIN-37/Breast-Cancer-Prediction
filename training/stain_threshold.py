"""Add a threshold to colour_stats.json: the 99.5th percentile of the stain score over training images,
so the site warns only for pictures less slide-like than almost every real training slide."""
import json, random, sys
from pathlib import Path
import numpy as np
from PIL import Image
import train

run = Path(sys.argv[1]); st = json.load(open(run / "colour_stats.json"))
rows = train.index(Path("data/BreaKHis_v1")); split = json.load(open(run / "split.json"))["split"]
tr = [r for r in rows if split[r["patient"]] != "test"]
def score(path, size=None):
    img = Image.open(path).convert("RGB")
    s = 280 / min(img.size); img = img.resize((round(img.width * s), round(img.height * s)))
    a = np.asarray(img, dtype=np.float32) / 255
    mx, mn = a.max(2), a.min(2); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    f = np.array([*a.reshape(-1, 3).mean(0), sat.mean(), (mn > 0.85).mean(), a[..., 0].mean() - a[..., 1].mean()])
    return float(np.sqrt((((f - st["mean"]) / np.maximum(st["std"], 1e-6)) ** 2).mean()))
random.seed(1)
sc = np.array([score(r["path"]) for r in random.sample(tr, 1500)])
te = np.array([score(r["path"]) for r in rows if split[r["patient"]] == "test"][::4])
st["threshold"] = float(np.percentile(sc, 99.5)) * 1.15
st.pop("train_scores_p99", None)
json.dump(st, open(run / "colour_stats.json", "w"), indent=1)
print("threshold", round(st["threshold"], 3), "test slides flagged", f"{(te > st['threshold']).mean():.1%}")
