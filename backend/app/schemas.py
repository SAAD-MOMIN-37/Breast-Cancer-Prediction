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
    looks_like_slide: bool = Field(..., description="False means the image is not a microscope slide and no verdict is given")
    stain_score: float
    guard_score: float = Field(..., description="Probability that the image is not a microscope slide")
    message: str | None = None
    diagnosis: str | None = None
    prob_malignant: float | None = None
    confidence: float | None = None
    top_type: str | None = None
    types: list[SlideType] | None = None
    regions_agreeing: int | None = Field(None, description="How many of the five crops agree with the verdict")
    heatmap_png: str | None = None
