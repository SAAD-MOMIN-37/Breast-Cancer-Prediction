"""API routes."""

from __future__ import annotations

import logging

from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile

from .features import FEATURES
from .model import MODEL_LABELS
from .schemas import ModelInfo, PredictRequest, PredictResponse, SlideResponse
from .slide import BadImage

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/cancer", tags=["Cancer prediction"])


@router.post("/predict", response_model=PredictResponse)
def predict(body: PredictRequest, request: Request) -> dict:  # type: ignore[valid-type]
    try:
        return request.app.state.ensemble.predict(body.model_dump())  # type: ignore[attr-defined]
    except Exception:
        log.exception("Prediction failed")
        raise HTTPException(status_code=500, detail="The model could not score these values. Check that all 30 are numbers and try again.")


@router.get("/model", response_model=ModelInfo)
def model_info() -> dict:
    return {
        "features": FEATURES,
        "models": list(MODEL_LABELS.values()),
        "note": "Soft-voting ensemble trained on the Wisconsin Diagnostic Breast Cancer dataset. For learning only, not for diagnosis.",
    }


slide_router = APIRouter(prefix="/api/slide", tags=["Slide image analysis"])
MAX_UPLOAD = 25 * 1024 * 1024


@slide_router.post("/analyze", response_model=SlideResponse, response_model_exclude_none=True)
async def analyze(request: Request, image: UploadFile = File(..., description="H&E stained breast biopsy image"),
                  heatmap: bool = Query(False, description="Include a greyscale PNG of where the model looked")) -> dict:
    model = getattr(request.app.state, "slide", None)
    if model is None:
        raise HTTPException(status_code=503, detail="The slide model is not installed on this server.")
    data = await image.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(status_code=413, detail="The image is over 25 MB. Send a smaller copy.")
    try:
        img = model.read(data)
    except BadImage as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    try:
        return model.analyse(img, heatmap=heatmap)
    except Exception:
        log.exception("Slide analysis failed")
        raise HTTPException(status_code=500, detail="The model could not analyse this image. Try a different file.")
