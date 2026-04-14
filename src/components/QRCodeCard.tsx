import { useRef } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface QRCodeCardProps {
  name: string;
  subtitle?: string;
  qrCodeDataUrl: string;
  className?: string;
}

export function QRCodeCard({
  name,
  subtitle,
  qrCodeDataUrl,
  className = "",
}: QRCodeCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleDownload = () => {
    const qrImg = new window.Image();
    qrImg.src = qrCodeDataUrl;
    qrImg.onload = () => {
      const size = 256;
      const labelHeight = 40;
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = size;
      canvas.height = size + labelHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Fill background
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size + labelHeight);

      // Draw QR code
      ctx.drawImage(qrImg, 0, 0, size, size);

      // Draw name label
      ctx.font = "bold 18px sans-serif";
      ctx.fillStyle = "#562B77";
      ctx.textAlign = "center";
      ctx.fillText(name, size / 2, size + 28);

      // Download
      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = url;
      link.download = `qr-${name.replace(/\s+/g, "-").toLowerCase()}.png`;
      link.click();
    };
  };

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-6 text-center space-y-4 ${className}`}
    >
      <div>
        <h3 className="font-semibold text-lg">{name}</h3>
        {subtitle && (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>
      <div className="inline-block rounded-2xl border border-border p-4 bg-background">
        <img
          src={qrCodeDataUrl}
          alt={`QR Code for ${name}`}
          className="w-48 h-48 mx-auto"
          loading="lazy"
        />
      </div>
      {/* Hidden canvas for download */}
      <canvas ref={canvasRef} style={{ display: "none" }} />
      <Button
        onClick={handleDownload}
        className="w-full h-10 rounded-xl text-sm"
      >
        <Download className="w-4 h-4" /> Download QR Code
      </Button>
    </div>
  );
}
