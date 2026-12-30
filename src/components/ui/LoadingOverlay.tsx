import { pub } from "@/lib/base";
import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { tt, useLang } from "@/lib/lang";

/** true saat model 3D selesai dimuat (atau failsafe 12 dtk). */
export function useSceneReady() {
  const { progress } = useProgress();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), 12_000);
    return () => clearTimeout(id);
  }, []);
  return progress >= 100 || timedOut;
}

export function LoadingOverlay() {
  useLang();
  const { progress } = useProgress();
  const ready = useSceneReady();
  if (ready) return null;

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center rounded-[14px] bg-tint/95">
      <img src={pub("themis-logo.png")} alt="THEMIS" className="h-9 w-auto" />
      <p className="mt-5 text-body font-semibold text-ink">{tt("Menyiapkan kereta 3D…", "Preparing the 3D train…")}</p>
      <p className="mt-1 text-label text-muted">{tt("10 gerbong dengan penumpang sesuai tingkat kepadatan", "10 cars, with riders matching each car\u2019s crowding")}</p>
      <div className="mt-6 w-64">
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${Math.max(4, progress)}%` }}
          />
        </div>
        <div className="mt-2 text-right tnum text-label text-faint">{Math.round(progress)}%</div>
      </div>
    </div>
  );
}
