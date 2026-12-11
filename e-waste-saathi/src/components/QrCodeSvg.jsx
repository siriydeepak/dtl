import { useMemo } from 'react';
import QRCode from 'qrcode';

export default function QrCodeSvg({ value, size = 160, title = 'QR Code' }) {
  const { pathD, moduleCount } = useMemo(() => {
    try {
      const creator = QRCode?.create || QRCode?.default?.create;
      if (!creator) return { pathD: '', moduleCount: 21 };
      const qr = creator(String(value || 'E-Waste Saathi'), { errorCorrectionLevel: 'M' });
      const n = qr.modules.size;
      const data = qr.modules.data;
      let d = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (data[r * n + c]) {
            d += `M${c},${r}h1v1h-1z`;
          }
        }
      }
      return { pathD: d, moduleCount: n };
    } catch {
      return { pathD: '', moduleCount: 21 };
    }
  }, [value]);

  const quiet = 2;
  const total = moduleCount + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-${quiet} -${quiet} ${total} ${total}`}
      role="img"
      aria-label={title}
      shapeRendering="crispEdges"
      style={{
        display: 'block',
        margin: '0 auto',
        background: '#ffffff',
        borderRadius: Math.max(6, Math.round(size * 0.06)),
        border: '1px solid #dce7df',
      }}
    >
      <rect x={-quiet} y={-quiet} width={total} height={total} fill="#ffffff" />
      <path d={pathD} fill="#113c2b" />
    </svg>
  );
}
