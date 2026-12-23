import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.features import FEATURES  # noqa: E402
from app.main import app  # noqa: E402

BENIGN_331 = [12.98, 19.35, 84.52, 514.0, 0.09579, 0.1125, 0.07107, 0.0295, 0.1761, 0.0654, 0.2684, 0.5664, 2.465, 20.65, 0.00573, 0.03255, 0.04393, 0.00981, 0.02751, 0.00457, 14.42, 21.95, 99.21, 634.3, 0.1288, 0.3253, 0.3439, 0.09858, 0.3596, 0.09166]
MALIGNANT_239 = [17.46, 39.28, 113.4, 920.6, 0.09812, 0.1298, 0.1417, 0.08811, 0.1809, 0.05966, 0.5366, 0.8561, 3.002, 49.0, 0.00486, 0.02785, 0.02602, 0.01374, 0.01226, 0.00276, 22.51, 44.87, 141.2, 1408.0, 0.1365, 0.3735, 0.3241, 0.2066, 0.2853, 0.08496]


def payload(values):
    return dict(zip(FEATURES, values))


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
