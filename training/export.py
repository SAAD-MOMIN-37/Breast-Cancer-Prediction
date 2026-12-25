"""Export the trained model to ONNX for the browser and check it against PyTorch.

The graph takes a batch of 224x224 normalised crops and returns
  probs (B, 8)        softmax over tumour types
  cam   (B, 8, 7, 7)  class activation maps: where in each crop the evidence for each type sits
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import timm
import torch
import torch.nn as nn
from onnxruntime.transformers.float16 import convert_float_to_float16


class WithCam(nn.Module):
    def __init__(self, m):
        super().__init__()
        self.m = m

    def forward(self, x):
        f = self.m.forward_features(x)                 # (B, C, 7, 7)
        feat = self.m.forward_head(f, pre_logits=True)  # (B, C) pooled features, used to spot non-slide images
        logits = self.m.get_classifier()(feat)         # (B, 8)
        w = self.m.get_classifier().weight             # (8, C)
        cam = torch.einsum("kc,bchw->bkhw", w, f)
        return logits.softmax(1), cam, feat


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", default="run")
    ap.add_argument("--arch", default="efficientnet_b0.ra_in1k")
    ap.add_argument("--size", type=int, default=224)
    a = ap.parse_args()
    run = Path(a.run)
    m = timm.create_model(a.arch, pretrained=False, num_classes=8)
    m.load_state_dict(torch.load(run / "model.pt", map_location="cpu"))
    net = WithCam(m).eval()
    x = torch.randn(5, 3, a.size, a.size)
    fp32 = run / "model_fp32.onnx"
    torch.onnx.export(net, x, fp32, input_names=["input"], output_names=["probs", "cam", "feat"],
                      dynamic_axes={"input": {0: "batch"}, "probs": {0: "batch"}, "cam": {0: "batch"}, "feat": {0: "batch"}}, opset_version=17, dynamo=False)
    fp16 = run / "model.onnx"
    model16 = convert_float_to_float16(onnx.load(fp32), keep_io_types=True)
    onnx.save(model16, fp16)

    with torch.no_grad():
        ref_p, ref_c, ref_f = (t.numpy() for t in net(x))
    for path in (fp32, fp16):
        s = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
        p, c, f = s.run(None, {"input": x.numpy()})
        print(path.name, f"{path.stat().st_size / 1e6:.1f} MB",
              "max prob diff", float(np.abs(p - ref_p).max()), "argmax equal", bool((p.argmax(1) == ref_p.argmax(1)).all()),
              "cam corr", float(np.corrcoef(c.ravel(), ref_c.ravel())[0, 1]), "feat corr", float(np.corrcoef(f.ravel(), ref_f.ravel())[0, 1]))
    json.dump({"input": [1, 3, a.size, a.size], "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]}, open(run / "preprocess.json", "w"))


if __name__ == "__main__":
    main()
