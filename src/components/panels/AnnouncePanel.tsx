import { useEffect, useState } from "react";
import { Megaphone, Play, SkipForward } from "lucide-react";
import { useJourney, useAdviceGate } from "@/store/useJourney";
import { currentScript, hasVoice, speakScript, useVoice, type VoiceLang, type VoiceMode } from "@/store/useVoice";
import { cn } from "@/lib/cn";
import { tt, useLang } from "@/lib/lang";

const MODES = (): { id: VoiceMode; label: string }[] => [
  { id: "petugas", label: tt("Petugas menekan", "Staff press play") },
  { id: "otomatis", label: tt("Otomatis", "Automatic") },
];
const LANGS: { id: VoiceLang; label: string }[] = [
  { id: "id", label: "Indonesia" },
  { id: "en", label: "English" },
  { id: "id+en", label: "Indonesia + English" },
];

/**
 * Pengumuman peron: naskah siap baca (ID + EN). Mode "Petugas memutuskan"
 * tidak pernah bersuara tanpa klik; mode "Otomatis" membacakan sekali per
 * antarstasiun. Keduanya diam di zona diam.
 */
export function AnnouncePanel({ dark = false }: { dark?: boolean }) {
  useLang();
  const mode = useVoice((s) => s.mode);
  const lang = useVoice((s) => s.lang);
  const setMode = useVoice((s) => s.setMode);
  const setLang = useVoice((s) => s.setLang);
  const doneSegment = useVoice((s) => s.doneSegment);
  const lastBy = useVoice((s) => s.log[0]);
  const markDone = useVoice((s) => s.markDone);
  const segmentNo = useJourney((s) => s.segmentNo);
  // naskah berubah hanya saat snapshot / menit berganti
  const minute = useJourney((s) => Math.max(1, Math.ceil(s.j.timeToArrival / 60)));
  const snapAt = useJourney((s) => s.snapshot?.at);
  const gate = useAdviceGate();
  const [idVoice, setIdVoice] = useState(true);
  useEffect(() => {
    const check = () => setIdVoice(hasVoice("id"));
    check();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", check);
      return () => window.speechSynthesis.removeEventListener?.("voiceschanged", check);
    }
  }, []);
  void minute;
  void snapAt;
  const script = currentScript();
  const done = doneSegment === segmentNo;
  const sub = dark ? "text-white/65" : "text-muted";
  const seg = dark ? "bg-white/[0.06]" : "bg-tint";
  const segOn = dark ? "bg-white text-cr-bg" : "bg-white text-ink shadow-sm";

  return (
    <div className={cn("rounded-[12px] px-3.5 py-3", dark ? "bg-white/[0.04] text-white" : "bg-canvas text-ink")} data-tour="announce" data-no-i18n>
      <div className="flex items-center gap-1.5 text-[13px] font-bold">
        <Megaphone size={14} aria-hidden /> {tt("Pengumuman peron", "Platform announcement")}
      </div>
      <div className={cn("mt-2 flex rounded-[8px] p-0.5", seg)} role="radiogroup" aria-label={tt("Cara mengumumkan", "How to announce")}>
        {MODES().map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              "flex-1 rounded-[6px] px-2 py-1 text-[12.5px] font-semibold transition-colors duration-150",
              mode === m.id ? segOn : sub,
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1" role="radiogroup" aria-label={tt("Bahasa suara", "Voice language")}>
        {LANGS.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={lang === l.id}
            onClick={() => setLang(l.id)}
            className={cn(
              "rounded-[6px] px-2 py-0.5 text-[12px] font-semibold transition-colors duration-150",
              lang === l.id ? (dark ? "bg-white/20 text-white" : "bg-primary text-white") : cn(sub, "hover:opacity-100"),
            )}
          >
            {l.label}
          </button>
        ))}
      </div>

      {!gate.allowed ? (
        <p className={cn("mt-2 text-[13px]", sub)}>{tt("Tidak ada pengumuman sampai pintu tertutup.", "No announcement until the doors close.")}</p>
      ) : script ? (
        <>
          {/* Teks besar juga untuk penumpang Tuli */}
          <p className="mt-2 text-[15px] font-semibold leading-snug" lang="id">
            {script.id}
          </p>
          <p className={cn("mt-1 text-[13px] leading-snug", sub)} lang="en">
            {script.en}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {mode === "petugas" && !done && (
              <>
                <button
                  onClick={() => {
                    if (speakScript(script, lang)) markDone(segmentNo, script.id, "Disetujui petugas");
                  }}
                  className="btn-signal inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-[12.5px]"
                >
                  <Play size={12} fill="currentColor" /> {tt("Putar suara", "Play it")}
                </button>
                <button
                  onClick={() => markDone(segmentNo, script.id, "Dilewati petugas")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-semibold",
                    dark ? "bg-white/10" : "bg-white",
                  )}
                >
                  <SkipForward size={12} /> {tt("Lewati", "Skip")}
                </button>
              </>
            )}
            {done && lastBy && (
              <span className={cn("rounded-[6px] px-2 py-0.5 text-[12px] font-semibold", dark ? "bg-white/10" : "bg-white")}>
                {lastBy.by}
              </span>
            )}
            {mode === "otomatis" && !done && (
              <span className={cn("text-[12px]", sub)}>{tt("Dibacakan sekali di antara dua stasiun", "Read once between two stations")}</span>
            )}
          </div>
        </>
      ) : null}
      {!idVoice && lang !== "en" && (
        <p className={cn("mt-1.5 text-[12px]", sub)}>{tt("Perangkat ini belum punya suara Indonesia. Tulisannya tetap tampil.", "This device has no Indonesian voice. The text still shows.")}</p>
      )}
    </div>
  );
}
