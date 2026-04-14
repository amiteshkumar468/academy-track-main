import { useState, useCallback, useRef, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QrCode, CheckCircle2, XCircle, RotateCcw, RefreshCw } from 'lucide-react';
import { StudentQRPayload } from '@/lib/qrUtils';
import { markAttendance, uploadFaceImage, updateAttendanceWithImage } from '@/lib/supabaseStore';
import { useCameraDevices } from '@/hooks/useCameraDevices';
import { CameraSelector } from './CameraSelector';
import { AutoFaceCapture } from './AutoFaceCapture';
import { QRScanStep } from './QRScanStep';
import { Button } from '@/components/ui/button';

type Phase = 'face_ready' | 'scanning' | 'processing' | 'success' | 'error';

interface AttendanceResult {
  studentName: string;
  message: string;
  capturedImage?: string;
}

const RESULT_DISPLAY_MS = 1500;

export function DualCameraScanner() {
  const { devices, faceCameraId, setFaceCameraId, qrCameraId, setQrCameraId, isSameCamera, error: deviceError, refresh } = useCameraDevices();
  const [phase, setPhase] = useState<Phase>('face_ready');
  const [faceCaptured, setFaceCaptured] = useState(false);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const capturedBlobRef = useRef<Blob | null>(null);
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout>>();

  const handleReset = useCallback(() => {
    clearTimeout(resetTimerRef.current);
    setPhase('face_ready');
    setFaceCaptured(false);
    setCapturedDataUrl(null);
    capturedBlobRef.current = null;
    setResult(null);
    setErrorMessage(null);
  }, []);

  const scheduleReset = useCallback(() => {
    clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(handleReset, RESULT_DISPLAY_MS);
  }, [handleReset]);

  const handleFaceCapture = useCallback((blob: Blob, dataUrl: string) => {
    capturedBlobRef.current = blob;
    setCapturedDataUrl(dataUrl);
    setFaceCaptured(true);
    setPhase('scanning');
  }, []);

  const handleFaceError = useCallback((message: string) => {
    setErrorMessage(`Face camera: ${message}`);
    setPhase('error');
  }, []);

  const handleQRSuccess = useCallback(async (payload: StudentQRPayload) => {
    setPhase('processing');
    const blob = capturedBlobRef.current;
    const dataUrl = capturedDataUrl;

    const attendanceResult = await markAttendance(payload);

    if (attendanceResult.success && attendanceResult.record) {
      setResult({
        studentName: payload.studentName,
        message: attendanceResult.message,
        capturedImage: dataUrl || undefined,
      });
      setPhase('success');
      scheduleReset();

      // Fire-and-forget image upload — don't block UI
      if (blob) {
        uploadFaceImage(blob, attendanceResult.record.id).then((imageUrl) => {
          if (imageUrl) updateAttendanceWithImage(attendanceResult.record!.id, imageUrl);
        });
      }
    } else if (attendanceResult.alreadyMarked) {
      setResult({
        studentName: payload.studentName,
        message: attendanceResult.message,
        capturedImage: dataUrl || undefined,
      });
      setErrorMessage(attendanceResult.message);
      setPhase('error');
      scheduleReset();
    } else {
      setErrorMessage(attendanceResult.message);
      setPhase('error');
      scheduleReset();
    }
  }, [capturedDataUrl, scheduleReset]);

  const handleQRDuplicate = useCallback((message: string) => {
    setErrorMessage(message);
    setPhase('error');
    scheduleReset();
  }, [scheduleReset]);

  const handleQRInvalid = useCallback((_message: string) => {}, []);

  const phaseLabel = {
    face_ready: 'Step 1: Look at the camera',
    scanning: 'Step 2: Scan QR code',
    processing: 'Marking...',
    success: 'Done!',
    error: 'Error',
  }[phase];

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.1 }}
        className="w-full max-w-4xl"
      >
        {/* Header */}
        <div className="text-center mb-5">
          <motion.div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl gradient-primary shadow-glow mb-3"
            animate={{ scale: phase === 'processing' ? [1, 1.05, 1] : 1 }}
            transition={{ duration: 0.8, repeat: phase === 'processing' ? Infinity : 0 }}
          >
            <QrCode className="w-7 h-7 text-primary-foreground" />
          </motion.div>
          <h1 className="text-2xl font-bold text-foreground">Attendance Scanner</h1>
          <p className="text-sm text-muted-foreground mt-1">{phaseLabel}</p>
        </div>

        {/* Device error */}
        {deviceError && (
          <div className="mb-4 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-center">
            <p className="text-sm text-destructive">{deviceError}</p>
            <Button onClick={refresh} variant="outline" size="sm" className="mt-2">
              <RefreshCw className="w-4 h-4 mr-2" /> Retry
            </Button>
          </div>
        )}

        {/* Two-column layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
          {/* Left: Face capture */}
          <div className="space-y-3">
            <CameraSelector
              label="Face Camera"
              devices={devices}
              value={faceCameraId}
              onChange={setFaceCameraId}
              conflict={!!isSameCamera}
            />
            <AutoFaceCapture
              deviceId={faceCameraId}
              onCapture={handleFaceCapture}
              onError={handleFaceError}
              enabled={phase === 'face_ready'}
            />
            {faceCaptured && capturedDataUrl && (
              <div className="flex items-center gap-2 text-success text-sm font-medium">
                <CheckCircle2 className="w-4 h-4" />
                Face captured
              </div>
            )}
          </div>

          {/* Right: QR scanner */}
          <div className="space-y-3">
            <CameraSelector
              label="QR Scanner Camera"
              devices={devices}
              value={qrCameraId}
              onChange={setQrCameraId}
              conflict={!!isSameCamera}
            />
            <QRScanStep
              deviceId={qrCameraId}
              onScanSuccess={handleQRSuccess}
              onScanDuplicate={handleQRDuplicate}
              onScanInvalid={handleQRInvalid}
              enabled={faceCaptured && !isSameCamera}
            />
          </div>
        </div>

        {/* Result overlay */}
        <AnimatePresence mode="wait">
          {phase === 'processing' && (
            <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="text-center py-6">
              <div className="w-10 h-10 rounded-full border-3 border-primary border-t-transparent animate-spin mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Marking...</p>
            </motion.div>
          )}

          {phase === 'success' && result && (
            <motion.div key="success" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-5 rounded-2xl bg-success/10 border-2 border-success/20 text-center">
              {result.capturedImage && (
                <img src={result.capturedImage} alt="Student" className="w-16 h-16 rounded-full object-cover mx-auto mb-2 border-3 border-success" />
              )}
              <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-1" />
              <p className="text-lg font-bold text-success">{result.studentName}</p>
              <p className="text-sm text-muted-foreground">{result.message}</p>
            </motion.div>
          )}

          {phase === 'error' && (
            <motion.div key="error" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="p-5 rounded-2xl bg-destructive/10 border-2 border-destructive/20 text-center">
              {result?.capturedImage && (
                <img src={result.capturedImage} alt="Student" className="w-16 h-16 rounded-full object-cover mx-auto mb-2 border-3 border-warning" />
              )}
              <XCircle className="w-8 h-8 text-destructive mx-auto mb-1" />
              {result?.studentName && <p className="text-lg font-semibold">{result.studentName}</p>}
              <p className="text-sm text-muted-foreground">{errorMessage}</p>
              <Button onClick={handleReset} variant="outline" size="sm" className="mt-2">
                <RotateCcw className="w-4 h-4 mr-2" /> Retry
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
