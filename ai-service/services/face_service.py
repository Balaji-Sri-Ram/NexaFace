import os
import secrets
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

from utils.image_utils import (
    assess_face_quality,
    compute_eye_openness_score,
    compute_yaw_ratio,
    decode_base64_image,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_YUNET_PATH = os.path.join(BASE_DIR, "models", "face_detection_yunet_2023mar.onnx")
DEFAULT_SFACE_PATH = os.path.join(BASE_DIR, "models", "face_recognition_sface_2021dec.onnx")


class FaceService:
    """Thread-safe wrapper around OpenCV YuNet (detection) and SFace (recognition)."""

    CHALLENGES = {
        "blink": "Please blink your eyes naturally once or twice.",
        "turn_left": "Please turn your head slightly to your left.",
        "turn_right": "Please turn your head slightly to your right.",
    }

    def __init__(
        self,
        yunet_path: str = DEFAULT_YUNET_PATH,
        sface_path: str = DEFAULT_SFACE_PATH,
        score_threshold: float = 0.82,
        nms_threshold: float = 0.3,
        top_k: int = 10,
    ) -> None:
        if not os.path.exists(yunet_path):
            raise FileNotFoundError(f"YuNet model not found at {yunet_path}")
        if not os.path.exists(sface_path):
            raise FileNotFoundError(f"SFace model not found at {sface_path}")

        self.yunet_path = yunet_path
        self.sface_path = sface_path
        self._lock = threading.Lock()

        self.detector = cv2.FaceDetectorYN.create(
            model=yunet_path,
            config="",
            input_size=(320, 320),
            score_threshold=score_threshold,
            nms_threshold=nms_threshold,
            top_k=top_k,
        )
        self.recognizer = cv2.FaceRecognizerSF.create(
            model=sface_path,
            config="",
        )

    def _detect_raw(self, img: np.ndarray) -> Optional[np.ndarray]:
        h, w = img.shape[:2]
        with self._lock:
            self.detector.setInputSize((w, h))
            _, faces = self.detector.detect(img)
        return faces

    def detect_single_face(
        self,
        img: np.ndarray,
        min_face_size: int = 80,
        min_blur_var: float = 35.0,
        require_frontal: bool = False,
        max_yaw: float = 0.25,
    ) -> Dict[str, Any]:
        """Detect faces using YuNet and enforce single-face + quality constraints."""
        h, w = img.shape[:2]
        faces = self._detect_raw(img)

        if faces is None or len(faces) == 0:
            return {
                "status": "no_face",
                "message": "Please position your face in front of the camera.",
                "faceCount": 0,
                "bbox": None,
                "quality": None,
                "imageSize": {"width": w, "height": h},
            }

        if len(faces) > 1:
            return {
                "status": "multiple_faces",
                "message": "Multiple faces detected. Please ensure only one person is visible.",
                "faceCount": int(len(faces)),
                "bbox": None,
                "quality": None,
                "imageSize": {"width": w, "height": h},
            }

        face_row = faces[0]
        bbox = {
            "x": int(round(float(face_row[0]))),
            "y": int(round(float(face_row[1]))),
            "width": int(round(float(face_row[2]))),
            "height": int(round(float(face_row[3]))),
            "confidence": round(float(face_row[14]), 4),
        }

        passed, q_msg, metrics = assess_face_quality(
            img,
            face_row,
            min_face_size=min_face_size,
            min_blur_var=min_blur_var,
        )

        if not passed:
            return {
                "status": "low_quality",
                "message": q_msg,
                "faceCount": 1,
                "bbox": bbox,
                "quality": metrics,
                "imageSize": {"width": w, "height": h},
                "_face_row": face_row,
            }

        yaw = compute_yaw_ratio(face_row)
        metrics["yaw"] = round(yaw, 4)
        if require_frontal and abs(yaw) > max_yaw:
            return {
                "status": "not_frontal",
                "message": "Please look straight forward at the camera.",
                "faceCount": 1,
                "bbox": bbox,
                "quality": metrics,
                "imageSize": {"width": w, "height": h},
                "_face_row": face_row,
            }

        return {
            "status": "ok",
            "message": "Face detected clearly.",
            "faceCount": 1,
            "bbox": bbox,
            "quality": metrics,
            "imageSize": {"width": w, "height": h},
            "_face_row": face_row,
        }

    def extract_embedding(self, img: np.ndarray, face_row: np.ndarray) -> List[float]:
        """Align face and extract 128-D L2-normalized SFace embedding."""
        with self._lock:
            aligned = self.recognizer.alignCrop(img, face_row)
            feature = self.recognizer.feature(aligned)

        vec = feature.flatten().astype(np.float64)
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    @staticmethod
    def cosine_similarity(emb_a: List[float], emb_b: List[float]) -> float:
        a = np.asarray(emb_a, dtype=np.float64)
        b = np.asarray(emb_b, dtype=np.float64)
        denom = np.linalg.norm(a) * np.linalg.norm(b)
        if denom == 0.0:
            return 0.0
        return float(np.dot(a, b) / denom)

    def enroll_frames(self, frames_b64: List[str]) -> Dict[str, Any]:
        """Validate multiple enrollment frames and extract normalized SFace embeddings."""
        if not frames_b64:
            return {"success": False, "message": "No frames provided for enrollment.", "embeddings": []}

        embeddings: List[List[float]] = []
        rejected: List[Dict[str, Any]] = []

        for idx, b64 in enumerate(frames_b64):
            try:
                img = decode_base64_image(b64)
            except ValueError as exc:
                rejected.append({"index": idx, "reason": str(exc)})
                continue

            det = self.detect_single_face(img, min_face_size=70, min_blur_var=30.0)
            if det["status"] != "ok":
                rejected.append({"index": idx, "reason": det["message"]})
                continue

            emb = self.extract_embedding(img, det["_face_row"])
            embeddings.append(emb)

        if not embeddings:
            return {
                "success": False,
                "message": rejected[0]["reason"] if rejected else "No valid face frames captured.",
                "embeddings": [],
                "rejected": rejected,
            }

        # Check intra-enrollment consistency so all uploaded samples belong to the same person
        if len(embeddings) > 1:
            base = embeddings[0]
            for i in range(1, len(embeddings)):
                sim = self.cosine_similarity(base, embeddings[i])
                if sim < 0.40:
                    return {
                        "success": False,
                        "message": "Enrollment samples do not appear to be the same person. Please re-capture.",
                        "embeddings": [],
                        "rejected": rejected,
                    }

        return {
            "success": True,
            "message": f"Successfully extracted {len(embeddings)} face template(s).",
            "embeddings": embeddings,
            "acceptedCount": len(embeddings),
            "rejected": rejected,
        }

    def generate_liveness_challenge(self) -> Dict[str, str]:
        challenge_type = secrets.choice(list(self.CHALLENGES.keys()))
        return {
            "challengeType": challenge_type,
            "instruction": self.CHALLENGES[challenge_type],
            "issuedAt": str(int(time.time())),
        }

    def evaluate_liveness(
        self,
        frames_b64: List[str],
        challenge_type: str,
    ) -> Tuple[bool, str, Optional[np.ndarray], Optional[np.ndarray], Dict[str, Any]]:
        """
        Evaluate challenge-response liveness over a short burst of frames.
        Returns (passed, message, best_img, best_face_row, details).

        NOTE ON LIMITATIONS:
        2D RGB challenge-response liveness (blink / head-turn) mitigates static
        printed-photo spoofing, but cannot reliably defeat high-resolution video
        replay attacks or 3D masks without dedicated depth/IR hardware.
        """
        if challenge_type not in self.CHALLENGES:
            return False, "Invalid liveness challenge type.", None, None, {}

        if len(frames_b64) < 3:
            return False, "Insufficient frames for liveness verification.", None, None, {}

        yaws: List[float] = []
        eye_scores: List[float] = []
        embeddings: List[List[float]] = []
        valid_pairs: List[Tuple[np.ndarray, np.ndarray, float]] = []

        for b64 in frames_b64:
            try:
                img = decode_base64_image(b64)
            except ValueError:
                continue

            det = self.detect_single_face(img, min_face_size=75, min_blur_var=25.0)
            if det["status"] == "multiple_faces":
                return False, det["message"], None, None, {"status": "multiple_faces"}
            if det["status"] in ("no_face", "low_quality"):
                continue

            face_row = det["_face_row"]
            yaw = compute_yaw_ratio(face_row)
            eye_score = compute_eye_openness_score(img, face_row)
            emb = self.extract_embedding(img, face_row)

            yaws.append(yaw)
            eye_scores.append(eye_score)
            embeddings.append(emb)
            valid_pairs.append((img, face_row, abs(yaw)))

        if len(valid_pairs) < 3:
            return (
                False,
                "Please keep your face clearly visible while completing the liveness check.",
                None,
                None,
                {"validFrames": len(valid_pairs)},
            )

        # Ensure the same face is present across all liveness frames (anti-swap check)
        min_intra_sim = min(
            self.cosine_similarity(embeddings[0], embeddings[i]) for i in range(1, len(embeddings))
        )
        if min_intra_sim < 0.28:
            return (
                False,
                "Face consistency check failed during liveness verification.",
                None,
                None,
                {"minIntraSimilarity": round(min_intra_sim, 4)},
            )

        # Pick the most frontal frame for 1:1 identity matching
        best_idx = int(np.argmin([p[2] for p in valid_pairs]))
        best_img, best_face_row, _ = valid_pairs[best_idx]

        details = {
            "challengeType": challenge_type,
            "validFrames": len(valid_pairs),
            "minYaw": round(min(yaws), 4),
            "maxYaw": round(max(yaws), 4),
            "yawDelta": round(max(yaws) - min(yaws), 4),
        }

        if challenge_type == "turn_left":
            # User turns head to their left -> positive yaw shift in unmirrored frame
            passed = (max(yaws) >= 0.16) and ((max(yaws) - min(yaws)) >= 0.12)
            msg = "Liveness verified." if passed else "Please turn your head slightly to your left."
            return passed, msg, best_img, best_face_row, details

        if challenge_type == "turn_right":
            # User turns head to their right -> negative yaw shift in unmirrored frame
            passed = (min(yaws) <= -0.16) and ((max(yaws) - min(yaws)) >= 0.12)
            msg = "Liveness verified." if passed else "Please turn your head slightly to your right."
            return passed, msg, best_img, best_face_row, details

        # Blink challenge: measurable dip in eye-region edge/contrast score
        max_eye = max(eye_scores)
        min_eye = min(eye_scores)
        drop_ratio = (max_eye - min_eye) / max_eye if max_eye > 0 else 0.0
        details["eyeDropRatio"] = round(drop_ratio, 4)
        passed = drop_ratio >= 0.12
        msg = "Liveness verified." if passed else "Please blink your eyes clearly once or twice."
        return passed, msg, best_img, best_face_row, details

    def verify_one_to_one(
        self,
        enrolled_embeddings: List[List[float]],
        threshold: float,
        frame_b64: Optional[str] = None,
        liveness_frames_b64: Optional[List[str]] = None,
        challenge_type: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Perform strict 1:1 verification against ONLY the authenticated employee's
        enrolled embeddings. Never searches across other employees.
        """
        if not enrolled_embeddings:
            return {
                "verified": False,
                "status": "not_enrolled",
                "message": "No registered face templates found for your account.",
                "similarity": 0.0,
            }

        best_img: Optional[np.ndarray] = None
        best_face_row: Optional[np.ndarray] = None
        liveness_details: Dict[str, Any] = {}

        if challenge_type and challenge_type != "frontal" and liveness_frames_b64:
            live_ok, live_msg, best_img, best_face_row, liveness_details = self.evaluate_liveness(
                liveness_frames_b64, challenge_type
            )
            if not live_ok:
                return {
                    "verified": False,
                    "status": liveness_details.get("status", "liveness_failed"),
                    "message": live_msg,
                    "similarity": 0.0,
                    "liveness": liveness_details,
                }
        elif frame_b64:
            try:
                img = decode_base64_image(frame_b64)
            except ValueError as exc:
                return {"verified": False, "status": "invalid_image", "message": str(exc), "similarity": 0.0}

            det = self.detect_single_face(img, require_frontal=True, max_yaw=0.25)
            if det["status"] != "ok":
                return {
                    "verified": False,
                    "status": det["status"],
                    "message": det["message"],
                    "similarity": 0.0,
                    "bbox": det.get("bbox"),
                }
            best_img = img
            best_face_row = det["_face_row"]
        else:
            return {
                "verified": False,
                "status": "bad_request",
                "message": "No image frame provided for verification.",
                "similarity": 0.0,
            }

        live_embedding = self.extract_embedding(best_img, best_face_row)
        similarities = [self.cosine_similarity(live_embedding, ref) for ref in enrolled_embeddings]
        max_similarity = max(similarities) if similarities else 0.0
        mean_similarity = sum(similarities) / len(similarities) if similarities else 0.0
        # Require both best-template match and consistent average similarity across enrolled templates
        min_mean_required = max(0.30, threshold - 0.08)
        matched = (max_similarity >= threshold) and (
            len(similarities) == 1 or mean_similarity >= min_mean_required
        )

        return {
            "verified": bool(matched),
            "status": "verified" if matched else "mismatch",
            "message": "Face verified successfully!" if matched else "Face not matched. Please try again.",
            "similarity": round(max_similarity, 4),
            "meanSimilarity": round(mean_similarity, 4),
            "threshold": threshold,
            "liveness": liveness_details,
        }
