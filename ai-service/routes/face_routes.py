import os
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from services.face_service import FaceService
from utils.image_utils import decode_base64_image

router = APIRouter(prefix="/api/v1", tags=["Face AI"])

_face_service: Optional[FaceService] = None


def get_face_service() -> FaceService:
    global _face_service
    if _face_service is None:
        _face_service = FaceService()
    return _face_service


def verify_internal_api_key(x_internal_api_key: Optional[str] = Header(default=None)) -> None:
    expected = os.getenv("AI_SERVICE_API_KEY", "nexaface-internal-ai-key-change-me")
    if not x_internal_api_key or x_internal_api_key != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal AI service request.",
        )


class DetectRequest(BaseModel):
    frame: str = Field(..., description="Base64-encoded image frame")
    requireFrontal: bool = Field(default=True, description="Require forward-facing head pose")


class EnrollRequest(BaseModel):
    frames: List[str] = Field(..., min_length=1, max_length=10)


class VerifyRequest(BaseModel):
    enrolledEmbeddings: List[List[float]] = Field(..., min_length=1)
    threshold: float = Field(default=0.363, ge=0.1, le=0.95)
    frame: Optional[str] = None
    livenessFrames: Optional[List[str]] = None
    challengeType: Optional[str] = None


@router.post("/detect", dependencies=[Depends(verify_internal_api_key)])
def detect_face(payload: DetectRequest):
    service = get_face_service()
    try:
        img = decode_base64_image(payload.frame)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    result = service.detect_single_face(img, require_frontal=payload.requireFrontal)
    result.pop("_face_row", None)
    return result


@router.post("/enroll", dependencies=[Depends(verify_internal_api_key)])
def enroll_face(payload: EnrollRequest):
    service = get_face_service()
    return service.enroll_frames(payload.frames)


@router.get("/liveness/challenge", dependencies=[Depends(verify_internal_api_key)])
def get_liveness_challenge():
    service = get_face_service()
    return service.generate_liveness_challenge()


@router.post("/verify", dependencies=[Depends(verify_internal_api_key)])
def verify_face(payload: VerifyRequest):
    service = get_face_service()
    return service.verify_one_to_one(
        enrolled_embeddings=payload.enrolledEmbeddings,
        threshold=payload.threshold,
        frame_b64=payload.frame,
        liveness_frames_b64=payload.livenessFrames,
        challenge_type=payload.challengeType,
    )
