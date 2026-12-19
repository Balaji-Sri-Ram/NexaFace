import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';

export default function FaceScannerModal({
  isOpen,
  mode = 'checkin',
  onClose,
  onSuccess,
  onManualFallback,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const loopTimerRef = useRef(null);
  const activeRef = useRef(false);
  const lastMismatchAtRef = useRef(0);
  const livenessBufferRef = useRef([]);

  const [statusMessage, setStatusMessage] = useState('Initializing camera...');
  const [statusTone, setStatusTone] = useState('neutral'); // neutral | warning | error | success
  const [challenge, setChallenge] = useState(null);
  const [scanToken, setScanToken] = useState(null);
  const [bbox, setBbox] = useState(null);
  const [videoDims, setVideoDims] = useState({ width: 640, height: 480 });
  const [cameraError, setCameraError] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [phase, setPhase] = useState('init'); // init | detecting | liveness | verifying | done

  const stopCamera = () => {
    activeRef.current = false;
    if (loopTimerRef.current) {
      clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    // Draw unmirrored raw frame so AI yaw & landmarks match camera coordinates
    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.85);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    activeRef.current = true;
    livenessBufferRef.current = [];
    lastMismatchAtRef.current = 0;
    setCompleted(false);
    setCameraError(false);
    setBbox(null);
    setPhase('init');
    setStatusTone('neutral');
    setStatusMessage('Initializing camera...');

    async function bootstrap() {
      try {
        // 1. Initialize backend scan session
        const initRes = await api.post('/attendance/scan/init', { mode });
        if (cancelled) return;

        if (initRes.data.alreadyMarked) {
          setStatusTone('warning');
          setStatusMessage(initRes.data.message || 'Your attendance has already been marked today.');
          setPhase('done');
          return;
        }

        setScanToken(initRes.data.scanToken);
        setChallenge(initRes.data.challenge);

        // 2. Request webcam permission
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setVideoDims({
            width: videoRef.current.videoWidth || 640,
            height: videoRef.current.videoHeight || 480,
          });
        }

        setPhase('detecting');
        setStatusMessage('Scanning your face...');
        runScanLoop(initRes.data.scanToken, initRes.data.challenge);
      } catch (err) {
        if (cancelled) return;
        if (err.name === 'NotAllowedError' || err.name === 'NotFoundError' || err.name === 'NotReadableError') {
          setCameraError(true);
          setStatusTone('error');
          setStatusMessage('Unable to access your camera. Please check camera permissions.');
        } else {
          setStatusTone('error');
          setStatusMessage(err.response?.data?.message || 'Unable to start attendance scanner.');
        }
      }
    }

    async function runScanLoop(activeToken, activeChallenge) {
      if (!activeRef.current || cancelled) return;

      const frame = captureFrame();
      if (!frame) {
        loopTimerRef.current = setTimeout(() => runScanLoop(activeToken, activeChallenge), 500);
        return;
      }

      try {
        // Step A: Fast YuNet detection & quality check
        const detRes = await api.post('/attendance/scan/detect', { frame });
        if (!activeRef.current || cancelled) return;

        const det = detRes.data;
        setBbox(det.bbox || null);

        if (det.status === 'no_face') {
          livenessBufferRef.current = [];
          setStatusTone('warning');
          setStatusMessage('Please position your face in front of the camera.');
          loopTimerRef.current = setTimeout(() => runScanLoop(activeToken, activeChallenge), 650);
          return;
        }

        if (det.status === 'multiple_faces') {
          livenessBufferRef.current = [];
          setStatusTone('error');
          setStatusMessage('Multiple faces detected. Please ensure only one person is visible.');
          loopTimerRef.current = setTimeout(() => runScanLoop(activeToken, activeChallenge), 650);
          return;
        }

        if (det.status === 'low_quality' || det.status === 'not_frontal') {
          setStatusTone('warning');
          setStatusMessage(det.message);
          loopTimerRef.current = setTimeout(() => runScanLoop(activeToken, activeChallenge), 600);
          return;
        }

        // Step B: Single, sharp, forward-facing face detected -> run 1:1 SFace verification immediately
        setPhase('verifying');
        setStatusTone('neutral');
        setStatusMessage('Scanning your face...');

        const verifyRes = await api.post('/attendance/scan/verify', {
          scanToken: activeToken,
          frame,
        });
        if (!activeRef.current || cancelled) return;

        const vData = verifyRes.data;

        if (vData.alreadyMarked) {
          stopCamera();
          setCompleted(true);
          setStatusTone('warning');
          setStatusMessage('Your attendance has already been marked today.');
          return;
        }

        if (vData.verified) {
          stopCamera();
          setCompleted(true);
          setPhase('done');
          setStatusTone('success');
          setStatusMessage('Face verified successfully!');
          setTimeout(() => {
            setStatusMessage(
              mode === 'checkout' ? 'Checked out successfully!' : 'Attendance marked successfully!'
            );
            if (onSuccess) onSuccess(vData.attendance);
          }, 700);
          return;
        }

        // Verification failed (mismatch or liveness failed) — keep scanning continuously
        const now = Date.now();
        if (vData.status === 'mismatch') {
          if (now - lastMismatchAtRef.current >= 4800 || lastMismatchAtRef.current === 0) {
            lastMismatchAtRef.current = now;
            setStatusTone('error');
            setStatusMessage('Face not matched. Please try again.');
          }
        } else {
          setStatusTone('warning');
          setStatusMessage(vData.message || 'Please follow the instructions on the screen.');
        }

        setPhase('detecting');
        loopTimerRef.current = setTimeout(() => runScanLoop(activeToken, activeChallenge), 700);
      } catch (err) {
        if (!activeRef.current || cancelled) return;
        const msg = err.response?.data?.message;
        if (err.response?.status === 401 && err.response?.data?.status === 'session_expired') {
          // Refresh scan token automatically
          try {
            const reinit = await api.post('/attendance/scan/init', { mode });
            setScanToken(reinit.data.scanToken);
            setChallenge(reinit.data.challenge);
            loopTimerRef.current = setTimeout(
              () => runScanLoop(reinit.data.scanToken, reinit.data.challenge),
              600
            );
            return;
          } catch {
            // fall through
          }
        }
        setStatusTone('error');
        setStatusMessage(msg || 'Verification interrupted. Retrying...');
        loopTimerRef.current = setTimeout(() => runScanLoop(activeToken, activeChallenge), 1200);
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toneClasses = {
    neutral: 'bg-[#14171A] text-white border-[#27272A]',
    warning: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    error: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
    success: 'bg-[#DCFCE7] text-[#14532D] border-[#BBF7D0]',
  };

  // Mirror bbox X coordinate to match CSS scaleX(-1) preview
  const overlayStyle = bbox
    ? {
        left: `${((videoDims.width - (bbox.x + bbox.width)) / videoDims.width) * 100}%`,
        top: `${(bbox.y / videoDims.height) * 100}%`,
        width: `${(bbox.width / videoDims.width) * 100}%`,
        height: `${(bbox.height / videoDims.height) * 100}%`,
      }
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E6E3DC] shadow-2xl overflow-hidden animate-modal-in">
        {/* Header */}
        <div className="px-6 py-4 bg-[#14171A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#4ADE80]" />
            <div>
              <h2 className="text-base font-semibold leading-tight">
                {mode === 'checkout' ? 'NexaFace Check-Out Scanner' : 'NexaFace Identity Scanner'}
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Look straight forward at the camera for 1:1 biometric verification
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="p-6 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#0D1013] border border-[#27272A]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Subtle scanning line while active */}
            {!completed && !cameraError && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="w-full h-0.5 bg-white/30 animate-scan-sweep" />
              </div>
            )}

            {/* Real-time YuNet bounding box */}
            {overlayStyle && !completed && (
              <div
                style={overlayStyle}
                className="pointer-events-none absolute border-2 border-[#4ADE80] rounded-lg transition-all duration-150"
              >
                <span className="absolute -top-6 left-0 px-1.5 py-0.5 text-[10px] font-mono bg-[#14171A]/90 text-[#4ADE80] rounded">
                  FACE LOCKED
                </span>
              </div>
            )}

            {/* Camera Error Overlay */}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#14171A] text-white">
                <Camera className="w-10 h-10 text-[#F87171] mb-3" />
                <p className="text-sm font-medium max-w-sm">
                  Unable to access your camera. Please check camera permissions.
                </p>
              </div>
            )}

            {/* Success Overlay */}
            {completed && statusTone === 'success' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#14171A]/85 text-white animate-fade-up">
                <CheckCircle2 className="w-14 h-14 text-[#4ADE80] mb-3" />
                <p className="text-lg font-semibold">{statusMessage}</p>
              </div>
            )}
          </div>

          {/* Status Message Bar */}
          <div
            className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center gap-2.5 transition-colors ${toneClasses[statusTone]}`}
          >
            {statusTone === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {statusTone === 'warning' && <AlertTriangle className="w-4 h-4 shrink-0" />}
            {statusTone === 'error' && <XCircle className="w-4 h-4 shrink-0" />}
            {statusTone === 'neutral' && <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />}
            <span>{statusMessage}</span>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-1">
            <p className="text-xs text-[#71717A]">
              Frames are processed in-memory and never stored.
            </p>
            {onManualFallback && !completed && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                  onManualFallback();
                }}
                className="text-xs font-semibold text-[#14171A] underline underline-offset-4 hover:text-[#0F5132] cursor-pointer"
              >
                Use Non-Biometric Check-In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
