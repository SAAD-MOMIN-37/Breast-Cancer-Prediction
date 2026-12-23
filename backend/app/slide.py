"""Histopathology image analysis with the BreakHis-trained network (ONNX), mirroring the website's in-browser code."""

from __future__ import annotations

import base64
import io
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, UnidentifiedImageError

TYPES = [
    ("adenosis", "Adenosis", False), ("fibroadenoma", "Fibroadenoma", False),
    ("phyllodes_tumor", "Phyllodes tumour", False), ("tubular_adenoma", "Tubular adenoma", False),
    ("ductal_carcinoma", "Ductal carcinoma", True), ("lobular_carcinoma", "Lobular carcinoma", True),
    ("mucinous_carcinoma", "Mucinous carcinoma", True), ("papillary_carcinoma", "Papillary carcinoma", True),
]
SIZE, SCALE = 224, 1.25
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
MAX_PIXELS = 40_000_000  # refuse decompression bombs


class BadImage(ValueError):
    """The upload is not a readable image."""


@dataclass
class SlideModel:
    session: ort.InferenceSession
    colour: dict

    @classmethod
    def load(cls, folder: Path) -> "SlideModel":
        opts = ort.SessionOptions()
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        session = ort.InferenceSession(str(folder / "model.onnx"), opts, providers=["CPUExecutionProvider"])
        colour = json.loads((folder / "colour_stats.json").read_text())
        return cls(session, colour)

    @staticmethod
    def read(data: bytes) -> Image.Image:
        Image.MAX_IMAGE_PIXELS = MAX_PIXELS
        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise BadImage("The file could not be read as an image. Send a PNG, JPEG, WebP or TIFF picture of a slide.") from exc
        return img.convert("RGB")

    def _stain_score(self, a: np.ndarray) -> float:
        mx, mn = a.max(2), a.min(2)
        sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
        f = np.array([*a.reshape(-1, 3).mean(0), sat.mean(), (mn > 0.85).mean(), a[..., 0].mean() - a[..., 1].mean()])
        z = (f - np.array(self.colour["mean"])) / np.maximum(np.array(self.colour["std"]), 1e-6)
        return float(np.sqrt((z ** 2).mean()))

    def analyse(self, img: Image.Image, heatmap: bool = False) -> dict:
        s = SIZE * SCALE / min(img.size)
        w, h = max(SIZE, round(img.width * s)), max(SIZE, round(img.height * s))
        a = np.asarray(img.resize((w, h), Image.BILINEAR), dtype=np.float32) / 255
        boxes = [((w - SIZE) // 2, (h - SIZE) // 2), (0, 0), (w - SIZE, 0), (0, h - SIZE), (w - SIZE, h - SIZE)]
        x = np.stack([((a[y:y + SIZE, x0:x0 + SIZE] - MEAN) / STD).transpose(2, 0, 1) for x0, y in boxes]).astype(np.float32)
        probs, cam = self.session.run(None, {"input": x})
        mean = probs.mean(0)
        p_mal = float(mean[4:].sum())
        top = int(mean.argmax())
        out = {
            "diagnosis": "Malignant" if p_mal > 0.5 else "Benign",
            "prob_malignant": p_mal,
            "confidence": max(p_mal, 1 - p_mal),
            "top_type": TYPES[top][0],
            "types": [{"key": k, "name": n, "malignant": m, "prob": float(mean[i])} for i, (k, n, m) in enumerate(TYPES)],
            "regions_agreeing": int(sum((p[4:].sum() > 0.5) == (p_mal > 0.5) for p in probs)),
            "stain_score": self._stain_score(a),
        }
        out["looks_like_slide"] = out["stain_score"] <= self.colour.get("threshold", float("inf"))
        if heatmap:
            out["heatmap_png"] = self._heatmap(cam[:, top], boxes, w, h)
        return out

    @staticmethod
    def _heatmap(cams: np.ndarray, boxes, w: int, h: int) -> str:
        acc, cnt = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
        for c, (x0, y0) in zip(cams, boxes):
            up = np.asarray(Image.fromarray(c.astype(np.float32)).resize((SIZE, SIZE), Image.BILINEAR))
            acc[y0:y0 + SIZE, x0:x0 + SIZE] += up
            cnt[y0:y0 + SIZE, x0:x0 + SIZE] += 1
        acc = np.where(cnt > 0, acc / np.maximum(cnt, 1), acc.min())
        t = np.clip(((acc - acc.min()) / max(float(np.ptp(acc)), 1e-6) - 0.35) / 0.65, 0, 1)
        buf = io.BytesIO()
        Image.fromarray((t * 255).astype(np.uint8), mode="L").save(buf, format="PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
