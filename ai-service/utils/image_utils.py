import base64
import binascii
from typing import Tuple, Dict, Any
import cv2
import numpy as np


def decode_base64_image(data_url_or_b64: str) -> np.ndarray:
    """Decode a base64 string (with or without data URI prefix) into a BGR OpenCV image."""
    if not data_url_or_b64:
        raise ValueError("Empty image payload")

    payload = data_url_or_b64.split(",", 1)[1] if "," in data_url_or_b64 else data_url_or_b64
    try:
        raw_bytes = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Invalid base64 image encoding") from exc

    np_arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise ValueError("Unable to decode image bytes")
    return img


def assess_face_quality(
    img: np.ndarray,
    face_row: np.ndarray,
    min_face_size: int = 80,
    min_blur_var: float = 40.0,
    min_brightness: float = 35.0,
    max_brightness: float = 235.0,
) -> Tuple[bool, str, Dict[str, Any]]:
    """
    Evaluate face bounding box size, sharpness (Laplacian variance), and brightness.
    face_row format from YuNet: [x, y, w, h, rx, ry, lx, ly, nx, ny, rmx, rmy, lmx, lmy, score]
    """
    h_img, w_img = img.shape[:2]
    x, y, w, h = [int(round(v)) for v in face_row[:4]]

    # Clamp ROI inside image bounds
    x1 = max(0, x)
    y1 = max(0, y)
    x2 = min(w_img, x + w)
    y2 = min(h_img, y + h)

    if x2 <= x1 or y2 <= y1:
        return False, "Detected face is outside the frame.", {}

    if w < min_face_size or h < min_face_size:
        return (
            False,
            "Move closer to the camera so your face is clearly visible.",
            {"width": w, "height": h},
        )

    # Check if face is clipped at frame edges
    if x < -10 or y < -10 or (x + w) > (w_img + 10) or (y + h) > (h_img + 10):
        return False, "Center your face inside the camera frame.", {"width": w, "height": h}

    face_roi = img[y1:y2, x1:x2]
    gray_roi = cv2.cvtColor(face_roi, cv2.COLOR_BGR2GRAY)

    blur_score = float(cv2.Laplacian(gray_roi, cv2.CV_64F).var())
    brightness = float(np.mean(gray_roi))

    metrics = {
        "width": w,
        "height": h,
        "blurScore": round(blur_score, 2),
        "brightness": round(brightness, 2),
        "confidence": round(float(face_row[14]), 4),
    }

    if blur_score < min_blur_var:
        return False, "Image is too blurry. Hold still in good lighting.", metrics
    if brightness < min_brightness:
        return False, "Lighting is too dark. Please move to a brighter area.", metrics
    if brightness > max_brightness:
        return False, "Lighting is too bright/overexposed. Adjust your lighting.", metrics

    return True, "Quality check passed", metrics


def compute_yaw_ratio(face_row: np.ndarray) -> float:
    """
    Estimate horizontal head yaw using YuNet 5-point landmarks:
    Returns normalized offset in [-1, 1]:
    - Negative (~ -0.25 or lower): turned toward user's left (camera right or left depending on mirror)
    - Positive (~ +0.25 or higher): turned toward opposite side
    - Near 0: frontal
    """
    rx, _ = float(face_row[4]), float(face_row[5])
    lx, _ = float(face_row[6]), float(face_row[7])
    nx, _ = float(face_row[8]), float(face_row[9])

    eye_dist = abs(lx - rx)
    if eye_dist < 1e-5:
        return 0.0
    eye_mid_x = (rx + lx) / 2.0
    return (nx - eye_mid_x) / (eye_dist / 2.0)


def compute_eye_openness_score(img: np.ndarray, face_row: np.ndarray) -> float:
    """
    Compute a lightweight eye-region vertical gradient/edge ratio around YuNet eye landmarks.
    When eyes blink/close, vertical contrast in the iris/sclera region drops noticeably
    compared to open-eye frames of the same person.
    """
    h_img, w_img = img.shape[:2]
    face_w = max(1.0, float(face_row[2]))
    rx, ry = int(round(face_row[4])), int(round(face_row[5]))
    lx, ly = int(round(face_row[6])), int(round(face_row[7]))

    patch_w = max(8, int(face_w * 0.14))
    patch_h = max(6, int(face_w * 0.08))

    scores = []
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    for ex, ey in [(rx, ry), (lx, ly)]:
        x1 = max(0, ex - patch_w)
        x2 = min(w_img, ex + patch_w)
        y1 = max(0, ey - patch_h)
        y2 = min(h_img, ey + patch_h)
        if x2 - x1 < 4 or y2 - y1 < 4:
            continue
        patch = gray[y1:y2, x1:x2]
        # Vertical Sobel captures eyelid/iris horizontal edges; std captures iris-sclera contrast
        sobel_y = cv2.Sobel(patch, cv2.CV_64F, 0, 1, ksize=3)
        scores.append(float(np.mean(np.abs(sobel_y))) + float(np.std(patch)) * 0.5)

    return float(np.mean(scores)) if scores else 0.0
