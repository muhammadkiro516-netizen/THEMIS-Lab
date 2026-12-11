import { memo, useMemo } from "react";
import { makeQr } from "@/lib/qr";

/** Kode QR sebagai SVG (zona tenang 4 modul). */
export const QrCode = memo(function QrCode({ text, size = 160, className, label }: { text: string; size?: number; className?: string; label?: string }) {
  const { d, n } = useMemo(() => {
    const q = makeQr(text);
    let path = "";
    q.modules.forEach((row, y) => row.forEach((on, x) => on && (path += `M${x + 4} ${y + 4}h1v1h-1z`)));
    return { d: path, n: q.size + 8 };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} className={className} role="img" aria-label={label ?? `Kode QR: ${text}`} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#0D1220" />
    </svg>
  );
});
