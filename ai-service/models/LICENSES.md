# Pretrained Model Licenses

NexaFace uses strictly free, open-source, commercially permissive pretrained models from the official [OpenCV Model Zoo](https://github.com/opencv/opencv_zoo).

## 1. YuNet Face Detection (`face_detection_yunet_2023mar.onnx`)
- **Source**: `https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet`
- **License**: **MIT License**
- **Commercial Use**: Permitted without restriction.
- **Details**: Lightweight, real-time face detector with 5-point facial landmarks (right eye, left eye, nose tip, right mouth corner, left mouth corner).

## 2. SFace Face Recognition (`face_recognition_sface_2021dec.onnx`)
- **Source**: `https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface`
- **License**: **Apache License 2.0**
- **Commercial Use**: Permitted without restriction.
- **Details**: Sigmoid-Constrained Hypersphere Loss face recognition model producing 128-dimensional L2-normalized embeddings.
- **Recommended Cosine Similarity Threshold (OpenCV Zoo Benchmark)**: `0.363` (calibrated and configurable via `AttendanceSettings.faceMatchThreshold` in MongoDB).
