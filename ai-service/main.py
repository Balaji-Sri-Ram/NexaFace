import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI

from routes.face_routes import get_face_service, router as face_router

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Preload YuNet and SFace models on startup
    get_face_service()
    yield


app = FastAPI(
    title="NexaFace AI Service",
    description="Internal YuNet + SFace face detection, 1:1 verification, and liveness microservice.",
    version="1.0.0",
    lifespan=lifespan,
)

app.include_router(face_router)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "nexaface-ai-service",
        "models": {
            "detector": "YuNet (face_detection_yunet_2023mar.onnx - MIT)",
            "recognizer": "SFace (face_recognition_sface_2021dec.onnx - Apache-2.0)",
        },
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "127.0.0.1")
    uvicorn.run("main:app", host=host, port=port, reload=False)
