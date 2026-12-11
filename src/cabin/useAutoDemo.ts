import { useEffect, useRef, useState } from "react";
import { useCabinLab } from "@/cabin/useCabinLab";
import { crowdRef } from "@/cabin/shared";
import { CAPACITY } from "@/cabin/layout";
import { useThemisStore } from "@/store/useThemisStore";
import { useJourney } from "@/store/useJourney";

/**
 * Demo otomatis ±70 detik: menjalankan seluruh cerita AI di satu gerbong
 * dengan keterangan di layar — aman dipakai saat presentasi.
 */
export interface DemoStep {
  title: string;
  text: string;
  dur: number;
  run: () => void;
}

function steps(): DemoStep[] {
  const lab = () => useCabinLab.getState();
  return [
    {
      title: "1 · Gerbong kosong",
      text: "Kamera merekam bingkai acuan lantai kosong. Seluruh lantai terlihat (hijau).",
      dur: 6000,
      run: () => {
        lab().setLighting("day");
        lab().setLayer("scan");
        lab().setActiveCam(0);
        crowdRef.current.fillInstant(0);
        lab().setManualCount(0);
      },
    },
    {
      title: "2 · Penumpang naik",
      text: "60 orang naik lewat pintu. AI menandai lantai yang tertutup (merah) dari piksel gambar, bukan dari jumlah orang.",
      dur: 9000,
      run: () => lab().setManualCount(60),
    },
    {
      title: "3 · Jam sibuk",
      text: "Penumpang bertambah sampai ±180 orang. Angka kamera mengikuti kebenaran simulasi; saat lantai hampir habis, kamera memberi tanda “jenuh”.",
      dur: 11000,
      run: () => lab().setManualCount(180),
    },
    {
      title: "4 · Malam hari",
      text: "Cahaya redup dan derau sensor naik. THEMIS memakai acuan profil malam; keyakinan turun sedikit.",
      dur: 7000,
      run: () => lab().setLighting("night"),
    },
    {
      title: "5 · Silau matahari",
      text: "Pantulan cahaya menjenuhkan sebagian lensa. Piksel silau ditandai “tidak terbaca” (abu-abu), keyakinan turun.",
      dur: 7000,
      run: () => lab().setLighting("glare"),
    },
    {
      title: "6 · CAM 2 terhalang",
      text: "Lensa CAM 2 tertutup. Zonanya abu-abu dan tidak ikut dihitung; tiga kamera lain tetap mengukur.",
      dur: 7500,
      run: () => {
        lab().setLighting("blocked");
        lab().setActiveCam(1);
      },
    },
    {
      title: "7 · Listrik padam",
      text: "Semua kamera gelap → keyakinan < 0,5. THEMIS memilih diam: gerbong ini tidak dipakai untuk saran.",
      dur: 7000,
      run: () => lab().setLighting("blackout"),
    },
    {
      title: "8 · Saran dijalankan",
      text: "Kondisi normal kembali. Kereta sedang berjalan di antara stasiun, jadi saran aktif. Sebagian penumpang pindah lewat sambungan; kamera mengukur gerbong ini makin lega.",
      dur: 15000,
      run: () => {
        // Saran hanya boleh saat kereta berjalan (bukan zona diam).
        useJourney.getState().jumpTo("RUNNING");
        lab().setLighting("day");
        lab().setActiveCam(0);
        window.setTimeout(() => {
          const carId = lab().carId;
          const cars = useThemisStore.getState().cars;
          const r = useThemisStore.getState().redistribution;
          let to = r && r.fromCarId === carId ? r.toCarId : -1;
          if (to < 0) {
            // gerbong terlega sebagai tujuan
            to = cars.reduce((best, c) => (c.carId !== carId && c.occupancyRatio < cars[best - 1].occupancyRatio ? c.carId : best), carId === 1 ? 2 : 1);
          }
          const k = Math.min(crowdRef.current.activeCount() - 60, Math.round(0.3 * CAPACITY));
          if (k > 0) lab().requestTransfer(k, to > carId ? 1 : -1, to);
        }, 2500);
      },
    },
  ];
}

export function useAutoDemo() {
  const [step, setStep] = useState<number | null>(null);
  const [list] = useState(steps);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    if (step == null) return;
    if (step >= list.length) {
      setStep(null);
      return;
    }
    list[step].run();
    startedAt.current = performance.now();
    timer.current = window.setTimeout(() => setStep((s) => (s == null ? null : s + 1)), list[step].dur);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [step, list]);

  return {
    step,
    current: step != null ? list[step] : null,
    total: list.length,
    startedAt,
    start: () => setStep(0),
    stop: () => setStep(null),
  };
}
