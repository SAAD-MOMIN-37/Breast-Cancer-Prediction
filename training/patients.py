"""Per-patient results on the held-out test patients, scored the way the website scores (five crops, fp16 ONNX)."""
import json, sys
from collections import defaultdict
from pathlib import Path
import numpy as np, onnxruntime as ort
from PIL import Image
import train
from guard import crops

run = Path(sys.argv[1] if len(sys.argv) > 1 else "../models/efficientnet_b0_224")
split = json.load(open(run / "split.json"))["split"]
sess = ort.InferenceSession(str(run / "model.onnx"), providers=["CPUExecutionProvider"])
rows = [r for r in train.index(Path("../data/BreaKHis_v1")) if split[r["patient"]] == "test"]
per = defaultdict(list)
for i, r in enumerate(rows):
    p, _, _ = sess.run(None, {"input": crops(Image.open(r["path"]).convert("RGB"), 224)})
    per[(r["patient"], r["cls"])].append(p.mean(0))
    if i % 300 == 0: print(i, len(rows), flush=True)
out = []
for (pid, label), ps in sorted(per.items(), key=lambda kv: kv[0][1]):
    ps = np.array(ps); mean = ps.mean(0)
    pm = float(mean[4:].sum())
    out.append({"id": f"P{len(out) + 1}", "type": int(label), "images": len(ps), "prob_malignant": round(pm, 3),
                "predicted_type": int(mean.argmax()), "binary_correct": (pm > 0.5) == (label >= 4),
                "images_binary_correct": round(float(((ps[:, 4:].sum(1) > 0.5) == (label >= 4)).mean()), 3)})
json.dump(out, open(run / "patients.json", "w"), indent=1)
print(sum(o["binary_correct"] for o in out), "of", len(out), "binary;", sum(o["predicted_type"] == o["type"] for o in out), "type")
