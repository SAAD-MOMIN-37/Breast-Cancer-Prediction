"""Breast cancer prediction API."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import settings
from .model import Ensemble
from .router import router, slide_router
from .slide import SlideModel

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.ensemble = Ensemble.load(settings.models_dir)
    logging.getLogger(__name__).info("Ensemble loaded from %s", settings.models_dir)
    slide_dir = settings.models_dir / "slide"
    if (slide_dir / "model.onnx").exists():
        app.state.slide = SlideModel.load(slide_dir)
        logging.getLogger(__name__).info("Slide model loaded from %s", slide_dir)
    yield


app = FastAPI(title="Breast Cancer Prediction API", version="4.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
app.include_router(router)
app.include_router(slide_router)


@app.get("/health", tags=["Health"])
def health() -> dict:
    return {"status": "ok", "model_loaded": hasattr(app.state, "ensemble"), "slide_model_loaded": hasattr(app.state, "slide")}


if settings.frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=settings.frontend_dist, html=True), name="frontend")
