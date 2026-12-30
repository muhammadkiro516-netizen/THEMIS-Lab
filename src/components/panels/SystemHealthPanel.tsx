import { tt } from "@/lib/lang";
import { useEffect, useRef, useState } from "react";
import { Camera, Cpu, Gauge, ScanLine } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { useThemisStore } from "@/store/useThemisStore";
import { labPerf } from "@/cabin/useCabinLab";
import { TOTAL_CAMERAS, NUM_CAMERAS_PER_CAR } from "@/lib/constants";
import { dec } from "@/lib/format";

/** fps halaman diukur dengan penghitung requestAnimationFrame (rata-rata 2 dtk). */
function useFps() {
  const [fps, setFps] = useState(0);
  const n = useRef(0);
  useEffect(() => {
    let raf = 0;
    let t0 = performance.now();
    const loop = (now: number) => {
      n.current++;
      if (now - t0 >= 2000) {
        setFps((n.current * 1000) / (now - t0));
        n.current = 0;
        t0 = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return fps;
}

/**
 * Kesehatan sistem — HANYA angka yang benar-benar diukur di browser ini:
 * fps, ms per tangkapan kamera, ms segmentasi di Web Worker, kamera aktif.
 */
export function SystemHealthPanel() {
  const fps = useFps();
  const conf = useThemisStore((s) => s.confidence);
  const unsureCars = Object.values(conf).filter((c) => c < 0.5).length;
  const camsActive = TOTAL_CAMERAS - unsureCars * NUM_CAMERAS_PER_CAR;
  const hasLab = labPerf.at > 0;

  const items = [
    { icon: Gauge, label: tt("Kecepatan layar", "Screen speed"), value: fps ? `${Math.round(fps)} fps` : "…" },
    { icon: Camera, label: tt("Per tangkapan kamera", "Per camera frame"), value: hasLab ? `${dec(labPerf.captureMs, 1)} ms` : tt("buka Lab", "open Lab") },
    { icon: Cpu, label: tt("Segmentasi (Worker)", "Segmentation (worker)"), value: hasLab ? `${dec(labPerf.processMs, 1)} ms` : tt("buka Lab", "open Lab") },
    { icon: ScanLine, label: "Kamera aktif", value: `${camsActive}/${TOTAL_CAMERAS}` },
  ];

  return (
    <Panel
      title="Sistem"
      action={<span className="text-[12px] text-faint">{tt("diukur di perangkat ini", "measured on this device")}</span>}
      bodyClassName="px-3 py-2.5"
    >
      <ul className="grid grid-cols-2 gap-1">
        {items.map((item) => (
          <li key={item.label} className="rounded-lg bg-canvas px-2.5 py-1.5">
            <span className="flex items-center gap-1.5 text-[12px] text-muted">
              <item.icon size={12} className="shrink-0 text-faint" />
              {item.label}
            </span>
            <span className="tnum font-mono text-[14px] font-medium text-ink">{item.value}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[12px] text-faint">{tt("Kamera simulasi. Ms kamera diambil dari sesi Lab Kamera terakhir.", "Simulated cameras. Camera ms come from the last Camera Lab session.")}</p>
    </Panel>
  );
}
