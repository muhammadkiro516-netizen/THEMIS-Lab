import { useState } from "react";
import { ChevronDown, ChevronUp, FlaskConical, Headset, Smartphone } from "lucide-react";
import { pub } from "@/lib/base";
import { tt, useLang } from "@/lib/lang";

const KEY = "themis.uji.kecil";

/**
 * Baris penjelasan di atas Uji Coba Digital: ini apa, arti angkanya, dan jalan ke dua layar lainnya.
 * Bisa dikecilkan (diingat selama kunjungan ini), tetapi kata "simulasi" tetap terlihat.
 */
export function UjiExplainer() {
  useLang();
  const [small, setSmall] = useState(() => {
    try {
      const s = sessionStorage.getItem(KEY);
      // HP: mulai kecil supaya 3D dan tombol "kereta datang" tetap terlihat di layar pertama.
      return s ? s === "1" : window.matchMedia("(max-width: 639px)").matches;
    } catch {
      return false;
    }
  });
  const toggle = () => {
    const n = !small;
    setSmall(n);
    try {
      sessionStorage.setItem(KEY, n ? "1" : "0");
    } catch {
      /* penyimpanan ditolak: berlaku di layar ini saja */
    }
  };
  const btn = "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[14px] font-bold transition";
  return (
    <section
      aria-label={tt("Tentang Uji Coba Digital", "About the Digital Test")}
      className="card flex shrink-0 flex-col gap-2 rounded-xl px-3 py-2 sm:px-4 lg:flex-row lg:items-center lg:gap-4"
      data-no-i18n
      data-uji-explainer
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 lg:items-center">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent-ink lg:mt-0">
          <FlaskConical size={18} aria-hidden />
        </span>
        <p className="min-w-0 text-[14px] leading-snug text-muted sm:text-[15px]">
          <b className="text-ink">{tt("Uji Coba Digital: tempat latihan AI.", "Digital Test: the AI’s practice ground.")}</b>{" "}
          {tt("Jadwal KRL 2026 asli · kepadatan simulasi. Uji lapangan: Jan–Mar 2027.", "Real 2026 KRL timetable · simulated crowding. Field test: Jan–Mar 2027.")}
          {!small && (
            <>
              {" "}
              <span className="font-semibold text-ink">{tt("% = seberapa penuh gerbong; 100% = 200 orang.", "% = how full a car is; 100% = 200 people.")}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-12 lg:pl-0">
        {!small && (
          <>
            <a href={pub("app/index.html")} className={`${btn} bg-accent text-on-accent hover:brightness-105`}>
              <Smartphone size={15} aria-hidden /> {tt("Lihat Aplikasi Penumpang", "See the Rider App")}
            </a>
            <a href={pub("pusat/index.html")} className={`${btn} bg-primary text-white hover:brightness-110`}>
              <Headset size={15} aria-hidden /> {tt("Lihat Pusat Operasi", "See the Operations Centre")}
            </a>
          </>
        )}
        <button type="button" onClick={toggle} aria-expanded={!small} className={`${btn} text-muted hover:bg-tint`}>
          {small ? <ChevronDown size={15} aria-hidden /> : <ChevronUp size={15} aria-hidden />}
          {small ? tt("Selengkapnya", "More") : tt("Kecilkan", "Hide")}
        </button>
      </div>
    </section>
  );
}
