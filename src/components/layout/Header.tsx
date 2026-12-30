import { pub } from "@/lib/base";
import { CircleHelp, Headset, Home, Pause, Play, Smartphone, Volume2, VolumeX } from "lucide-react";
import { useThemisStore, useStation } from "@/store/useThemisStore";
import { DENSITY_TEXT } from "@/lib/format";
import { LangSwitch } from "@/components/ui/LangSwitch";
import { StatusPill } from "@/components/ui/KpiCard";

interface HeaderProps {
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onHelp: () => void;
}

const iconBtn =
  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-2.5 text-label font-semibold text-muted transition hover:border-primary/30 hover:text-ink";

export function Header({ voiceEnabled, onToggleVoice, onHelp }: HeaderProps) {
  const station = useStation();
  const isLive = useThemisStore((s) => s.isLive);
  const toggleLive = useThemisStore((s) => s.toggleLive);

  return (
    <header className="card relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 overflow-hidden rounded-xl px-3 sm:px-4">
      <span aria-hidden className="safety-line absolute inset-x-0 bottom-0" />
      <div className="flex min-w-0 items-center gap-3">
        <a href="#/" title="Kembali ke beranda" className="shrink-0">
          <img src={pub("themis-logo.png")} alt="THEMIS" className="h-6 w-auto sm:h-7" />
        </a>
        <span className="hidden h-6 w-px bg-line sm:block" />
        <div className="hidden min-w-0 sm:block">
          <div className="truncate text-body font-semibold text-ink">Simulasi 3D</div>
          <div className="truncate text-label text-faint">KRL 10 gerbong di {station.name}</div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <StatusPill
          className="hidden md:inline-flex"
          label={isLive ? "Berjalan" : "Dijeda"}
          color={isLive ? DENSITY_TEXT.GREEN : DENSITY_TEXT.YELLOW}
          pulse={isLive}
        />
        <button onClick={toggleLive} className={`${iconBtn} max-sm:hidden`} title={isLive ? "Jeda simulasi" : "Lanjutkan simulasi"}>
          {isLive ? <Pause size={15} /> : <Play size={15} />}
          <span className="hidden lg:inline">{isLive ? "Jeda" : "Lanjut"}</span>
        </button>
        <button
          onClick={onToggleVoice}
          className={`${iconBtn} max-sm:hidden`}
          title={voiceEnabled ? "Matikan suara pengumuman" : "Nyalakan suara pengumuman"}
        >
          {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span className="hidden lg:inline">Suara</span>
        </button>
        <button onClick={onHelp} className={iconBtn} title="Putar ulang tur panduan" data-tour="help">
          <CircleHelp size={15} />
          <span className="hidden lg:inline">Panduan</span>
        </button>
        <LangSwitch />
        <a href={pub("pusat/index.html")} title="Pusat Operasi" className={iconBtn}>
          <Headset size={15} />
          <span className="hidden xl:inline">Pusat Operasi</span>
        </a>
        <a href={pub("app/index.html")} title="Aplikasi penumpang" className={iconBtn}>
          <Smartphone size={15} />
          <span className="hidden 2xl:inline">Aplikasi</span>
        </a>
        <a href="#/" title="Beranda" className={iconBtn}>
          <Home size={15} />
        </a>
      </div>
    </header>
  );
}
