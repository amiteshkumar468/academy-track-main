import { useEffect, useRef, useState, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { motion, AnimatePresence } from "framer-motion";
import { QrCode, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import {
  parseQRData,
  validateQRPayload,
  StudentQRPayload,
} from "@/lib/qrUtils";
import { Button } from "@/components/ui/button";

type ScanStatus = "scanning" | "success" | "duplicate" | "invalid" | "error";

interface ScanResultData {
  status: ScanStatus;
  message: string;
  studentName?: string;
}

interface QRScanStepProps {
  deviceId: string;
  onScanSuccess: (payload: StudentQRPayload) => void;
  onScanDuplicate: (message: string, studentName: string) => void;
  onScanInvalid: (message: string) => void;
  enabled: boolean;
}

const SCAN_INTERVAL_MS = 2;

export function QRScanStep({
  deviceId,
  onScanSuccess,
  onScanDuplicate,
  onScanInvalid,
  enabled,
}: QRScanStepProps) {
  const [scanResult, setScanResult] = useState<ScanResultData | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<string | null>(null);
  const cooldownRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const containerIdRef = useRef(
    `qr-reader-${Math.random().toString(36).slice(2, 8)}`,
  );

  // Ultra-fast scan loop
  const scanLoop = useCallback(async () => {
    if (!scannerRef.current || !scannerRef.current.isScanning) return;
    try {
      const result = await scannerRef.current.scanOnce();
      if (result && result.decodedText) {
        const decodedText = result.decodedText;
        if (!cooldownRef.current && decodedText !== lastScannedRef.current) {
          cooldownRef.current = true;
          lastScannedRef.current = decodedText;

          const payload = parseQRData(decodedText);
          if (!payload) {
            setScanResult({
              status: "invalid",
              message: "Invalid QR code format",
            });
            onScanInvalid("Invalid QR code format");
            setTimeout(() => {
              cooldownRef.current = false;
              lastScannedRef.current = null;
              setScanResult(null);
            }, 400);
          } else if (!validateQRPayload(payload)) {
            setScanResult({
              status: "invalid",
              message: "QR code verification failed",
            });
            onScanInvalid("QR code verification failed");
            setTimeout(() => {
              cooldownRef.current = false;
              lastScannedRef.current = null;
              setScanResult(null);
            }, 400);
          } else {
            setScanResult({
              status: "success",
              message: `QR verified: ${payload.studentName}`,
              studentName: payload.studentName,
            });
            onScanSuccess(payload);
          }
        }
      }
    } catch {}
    rafRef.current = window.setTimeout(scanLoop, SCAN_INTERVAL_MS);
  }, [onScanSuccess, onScanInvalid]);

  const stopScanner = useCallback(async () => {
    if (rafRef.current) {
      clearTimeout(rafRef.current);
      rafRef.current = null;
    }
    if (scannerRef.current?.isScanning) {
      try {
        await scannerRef.current.stop();
      } catch {}
      scannerRef.current = null;
    }
    setIsScanning(false);
  }, []);

  const startScanner = useCallback(async () => {
    if (!deviceId || !enabled) return;
    await stopScanner();
    try {
      setCameraError(null);
      const scanner = new Html5Qrcode(containerIdRef.current);
      scannerRef.current = scanner;
      await scanner.start(
        { deviceId: { exact: deviceId } },
        {
          fps: 60,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1,
          disableFlip: false,
        },
        () => {},
        () => {},
      );
      setIsScanning(true);
      rafRef.current = window.setTimeout(scanLoop, SCAN_INTERVAL_MS);
    } catch (error: any) {
      setCameraError(error?.message || "Failed to access QR camera");
      setIsScanning(false);
    }
  }, [deviceId, enabled, scanLoop, stopScanner]);

  useEffect(() => {
    if (enabled && deviceId) {
      startScanner();
    } else {
      stopScanner();
    }
    return () => {
      stopScanner();
    };
  }, [deviceId, enabled, startScanner, stopScanner]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full rounded-2xl overflow-hidden bg-card border border-border shadow-xl">
        <div
          id={containerIdRef.current}
          className="w-full aspect-square bg-muted"
          style={{ minHeight: "240px" }}
        />

        {isScanning && !scanResult && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="scanner-overlay absolute inset-0" />
            <div className="scan-line" />
            <div className="absolute top-6 left-6 w-10 h-10 border-l-3 border-t-3 border-primary rounded-tl-lg" />
            <div className="absolute top-6 right-6 w-10 h-10 border-r-3 border-t-3 border-primary rounded-tr-lg" />
            <div className="absolute bottom-6 left-6 w-10 h-10 border-l-3 border-b-3 border-primary rounded-bl-lg" />
            <div className="absolute bottom-6 right-6 w-10 h-10 border-r-3 border-b-3 border-primary rounded-br-lg" />
          </div>
        )}

        <AnimatePresence>
          {scanResult && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="absolute inset-0 flex items-center justify-center bg-background/90 backdrop-blur-sm"
            >
              <div
                className={`text-center p-6 rounded-2xl border-2 max-w-xs ${
                  scanResult.status === "success"
                    ? "text-success bg-success/10 border-success/20"
                    : scanResult.status === "invalid"
                      ? "text-destructive bg-destructive/10 border-destructive/20"
                      : ""
                }`}
              >
                {scanResult.status === "success" ? (
                  <CheckCircle2 className="w-12 h-12 mx-auto" />
                ) : (
                  <XCircle className="w-12 h-12 mx-auto" />
                )}
                {scanResult.studentName && (
                  <p className="text-lg font-semibold mt-3">
                    {scanResult.studentName}
                  </p>
                )}
                <p className="mt-2 text-sm opacity-80">{scanResult.message}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/95 p-6">
            <XCircle className="w-12 h-12 text-destructive mb-4" />
            <p className="text-center text-muted-foreground mb-4">
              {cameraError}
            </p>
            <Button onClick={startScanner} variant="outline">
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          </div>
        )}

        {!enabled && !cameraError && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted/80 backdrop-blur-sm">
            <p className="text-sm text-muted-foreground font-medium">
              QR scan activates after face capture
            </p>
          </div>
        )}

        {!deviceId && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted">
            <p className="text-sm text-muted-foreground">
              Select a camera above
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div
          className={`w-2 h-2 rounded-full ${
            isScanning ? "bg-success animate-pulse" : "bg-muted"
          }`}
        />
        <span className="text-sm text-muted-foreground">
          {!enabled
            ? "Waiting for face capture"
            : isScanning
              ? "Ready to scan QR code"
              : "Camera inactive"}
        </span>
      </div>
    </div>
  );
}
