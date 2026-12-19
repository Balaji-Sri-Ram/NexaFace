# NexaFace — AI-Powered Employee Face Recognition Attendance Management System

NexaFace is a production-oriented, open-source employee attendance management system built on the **MERN stack** (MongoDB, Express.js, React.js, Node.js) integrated with a private **Python FastAPI** microservice powered by **OpenCV YuNet** (face detection) and **SFace** (1:1 face recognition).

---

## 1. Architecture

```text
React Frontend (Vite + Tailwind CSS)
        │  HTTPS / REST + JWT
        ▼
Node.js / Express Backend (Auth, RBAC, AES-256-GCM, Audit Logs)
        │  Internal HTTP + X-Internal-API-Key (not exposed publicly)
        ▼
Python FastAPI AI Service (YuNet + SFace + NumPy + Liveness)
        │
        ▼
MongoDB (Employees, Attendance, AttendanceSettings, AuditLogs)
```

### Key Design Principles
- **Strict 1:1 Verification**: Live webcam frames are compared *only* against the decrypted SFace embeddings of the currently authenticated employee — never searched across all employees.
- **Zero Paid APIs**: 100% free and open-source stack.
- **Encrypted Biometrics**: 128-D SFace embeddings are encrypted at rest with **AES-256-GCM** and never returned in API responses (`select: false`). Raw biometric frames are processed in-memory and never persisted.
- **Replay & Duplicate Protection**: Short-lived signed `scanToken` nonces prevent replayed attendance requests; MongoDB enforces a unique compound index `{ employeeId: 1, date: 1 }` per organization-timezone day.
- **Consent & Non-Biometric Fallback**: Employees can grant/revoke biometric consent (revoking permanently deletes stored templates) and use a manual fallback check-in when permitted by policy.

---

## 2. Pretrained Models & Licenses

Both models are sourced from the official [OpenCV Model Zoo](https://github.com/opencv/opencv_zoo):

| Model | File | Purpose | License | Commercial Use |
|---|---|---|---|---|
| **YuNet** | `ai-service/models/face_detection_yunet_2023mar.onnx` | Face detection & 5-point landmarks | **MIT License** | Permitted |
| **SFace** | `ai-service/models/face_recognition_sface_2021dec.onnx` | 128-D face embedding extraction | **Apache License 2.0** | Permitted |

### Threshold Calibration & Liveness Limitations
- **Calibrated Threshold**: Default `faceMatchThreshold` is `0.363` (OpenCV Zoo SFace LFW cosine similarity benchmark) and is stored in MongoDB `AttendanceSettings` so admins can adjust it without code changes. Run `python calibrate.py --dataset-dir <folder>` in `ai-service/` to compute FAR/FRR on your organization's own webcam dataset.
- **Liveness Limitations**: NexaFace implements randomized challenge-response liveness (`blink`, `turn_left`, `turn_right`) using YuNet 5-point landmarks, eye-region vertical contrast, and intra-burst embedding consistency. While this mitigates static printed-photo attacks, 2D RGB webcam liveness cannot reliably defeat high-resolution video replay or 3D masks without dedicated depth/IR sensors.

---

## 3. Environment Variables

### `backend/.env`
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/nexaface
JWT_SECRET=your-strong-jwt-secret
JWT_EXPIRES_IN=8h
ENCRYPTION_KEY=64-hex-character-aes-256-key
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_API_KEY=your-internal-ai-service-key
FRONTEND_ORIGIN=http://localhost:5173
ORG_TIMEZONE=Asia/Kolkata
```

### `ai-service/.env`
```env
HOST=127.0.0.1
PORT=8000
AI_SERVICE_API_KEY=your-internal-ai-service-key
```

---

## 4. Setup & Running All Services

### Prerequisites
- Node.js 18+
- Python 3.10+
- MongoDB 7+ (`mongod`)

### 1. Start MongoDB
```bash
mongod --dbpath ./data/db --port 27017
```

### 2. Start Python AI Service
```bash
cd ai-service
python -m venv .venv
# Windows:
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

### 3. Seed & Start Express Backend
```bash
cd backend
npm install
npm run seed
npm start
```

Default seeded accounts:
- **Admin**: `admin@nexaface.io` / `Admin@123`
- **Employee**: `arjun@nexaface.io` / `Employee@123`

### 4. Start React Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 5. REST API Overview

| Endpoint | Method | Access | Description |
|---|---|---|---|
| `/api/health` | GET | Public | Backend + AI service health status |
| `/api/auth/login` | POST | Public | Email/password login returning JWT |
| `/api/auth/me` | GET / PUT | Auth | Get/update profile, password, or biometric consent |
| `/api/attendance/me` | GET | Auth | Today's status & 30-day history |
| `/api/attendance/scan/init` | POST | Auth | Issue signed `scanToken` & randomized liveness challenge |
| `/api/attendance/scan/detect` | POST | Auth | Real-time YuNet bounding box & quality check |
| `/api/attendance/scan/verify` | POST | Auth | 1:1 SFace + liveness verification & attendance persistence |
| `/api/attendance/manual` | POST | Auth | Non-biometric fallback check-in |
| `/api/attendance/checkout` | POST | Auth | Record check-out timestamp |
| `/api/employees` | GET / POST | Admin | List/search or register employees |
| `/api/employees/:id/enroll-face` | POST | Admin | Enroll/re-enroll encrypted SFace templates |
| `/api/employees/:id/face` | DELETE | Admin | Delete stored biometric templates |
| `/api/admin/dashboard` | GET | Admin | Daily attendance KPIs & failure breakdown |
| `/api/admin/attendance` | GET | Admin | Filtered attendance history |
| `/api/admin/attendance/export` | GET | Admin | Export filtered attendance as CSV |
| `/api/admin/audit-logs` | GET | Admin | Security & verification audit logs |
| `/api/admin/settings` | GET / PUT | Admin | Manage thresholds, windows & policies |
