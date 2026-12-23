"""Request and response models."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, create_model

from .features import FEATURES

# Measurements are non-negative: concavity and concave points are exactly 0 for some real biopsies.
# The upper bound only rejects obvious typos; the largest value in the dataset is about 4,250 (worst area).
_field = (float, Field(..., ge=0, le=10_000))
PredictRequest = create_model(  # type: ignore[call-overload]
    "PredictRequest",
    __config__=ConfigDict(extra="forbid"),
    **{name: _field for name in FEATURES},
)


class ModelVote(BaseModel):
    key: str
    name: str
    prob_malignant: float


class PredictResponse(BaseModel):
    diagnosis: str
    confidence: float
    prob_benign: float
    prob_malignant: float
    models: list[ModelVote]


class ModelInfo(BaseModel):
    features: list[str]
    models: list[str]
    note: str


class SlideType(BaseModel):
    key: str
    name: str
    malignant: bool
    prob: float


class SlideResponse(BaseModel):
    diagnosis: str
    prob_malignant: float
    confidence: float
    top_type: str
    types: list[SlideType]
    regions_agreeing: int = Field(..., description="How many of the five crops agree with the verdict")
    stain_score: float = Field(..., description="Distance of the image colours from the training slides; large means not an H&E slide")
    looks_like_slide: bool
    heatmap_png: str | None = None
