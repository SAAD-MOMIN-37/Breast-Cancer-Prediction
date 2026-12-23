"""The 30 Wisconsin Diagnostic Breast Cancer features, in training order."""

MEASURES = [
    "radius", "texture", "perimeter", "area", "smoothness",
    "compactness", "concavity", "concave_points", "symmetry", "fractal_dimension",
]
SUMMARIES = ["mean", "se", "worst"]

# API field names. The trained artefacts spell "concave points" with a space.
FEATURES = [f"{m}_{s}" for s in SUMMARIES for m in MEASURES]


def model_name(api_name: str) -> str:
    return api_name.replace("concave_points", "concave points")
