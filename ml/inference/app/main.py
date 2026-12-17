"""Phục vụ mô hình Locavia AI trong ml/inference."""
import sys
from pathlib import Path

INFERENCE_ROOT = Path(__file__).resolve().parent.parent
if str(INFERENCE_ROOT) not in sys.path:
    sys.path.insert(0, str(INFERENCE_ROOT))

from inference_api import app  # noqa: E402, F401

