import { CircleHelp, FlaskConical, Home, LayoutGrid, MonitorPlay, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { useVoice } from "@/store/useVoice";
import { JourneyBar } from "@/components/journey/JourneyBar";
import { A11yMenu } from "@/components/a11y/A11yMenu";

interface HeaderProps {
  onHelp: () => void;
}

const iconBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-canvas px-2.5 text-[13px] font-semibold text-muted transition-[transform,color,background-color] duration-150 ease-out hover:-translate-y-px hover:bg-tint hover:text-ink active:translate-y-px";

const navBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-primary px-2.5 text-[13px] font-semibold text-white transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-px hover:shadow-card active:translate-y-px";

export function Header({ onHelp }: HeaderProps) {
  const isLive = useThemisStore((s) => s.isLive);
  const toggleLive = useThemisStore((s) => s.toggleLive);
  const voiceMode = useVoice((s) => s.mode);
  const setVoiceMode = useVoice((s) => s.setMode);
  const auto = voiceMode === "otomatis";

  return (
    <header className="card relative z-30 flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 overflow-visible rounded-xl px-3 py-1.5 sm:px-4">
      <span aria-hidden className="safety-line absolute inset-x-0 bottom-0" />
      <div className="flex min-w-0 items-center gap-3">
        <a href="#/" title="Kembali ke beranda" className="shrink-0">
          <img src="/themis-logo.png" alt="THEMIS" className="h-6 w-auto sm:h-7" />
        </a>
        <span className="hidden h-6 w-px bg-line md:block" />
        <div className="hidden min-w-0 2xl:block">
          <div className="truncate text-[15px] font-bold text-ink">Dasbor petugas · KRL 10 gerbong</div>
          <div className="truncate text-[12px] text-faint">KA 1157 · rangkaian SF10-001 · data simulasi</div>
        </div>
        <JourneyBar className="hidden md:flex" compact />
      </div>

      <nav className="flex shrink-0 items-center gap-1.5" aria-label="Navigasi dasbor">
        <a href="#/peron" className={navBtn} title="Layar peron (Isyarat Peron)" data-tour="nav-peron">
          <MonitorPlay size={15} />
          <span className="hidden xl:inline">Layar peron</span>
        </a>
        <a href="#/kendali" className={navBtn} title="Ruang Kendali multi-kereta">
          <LayoutGrid size={15} />
          <span className="hidden xl:inline">Ruang Kendali</span>
        </a>
        <a href="#/uji" className={iconBtn} title="Uji 2D lawan 3D">
          <FlaskConical size={15} />
          <span className="hidden xl:inline">Uji 2D/3D</span>
        </a>
        <span className="mx-0.5 hidden h-6 w-px bg-line sm:block" />
        <button onClick={toggleLive} className={iconBtn} title={isLive ? "Jeda simulasi" : "Lanjutkan simulasi"} aria-label={isLive ? "Jeda simulasi" : "Lanjutkan simulasi"}>
          {isLive ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button
          onClick={() => setVoiceMode(auto ? "petugas" : "otomatis")}
          className={iconBtn}
          title={auto ? "Suara otomatis (klik: petugas memutuskan)" : "Petugas memutuskan (klik: suara otomatis)"}
          aria-label={auto ? "Mode suara: otomatis" : "Mode suara: petugas memutuskan"}
        >
          {auto ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span className="hidden 2xl:inline">{auto ? "Otomatis" : "Petugas"}</span>
        </button>
        <A11yMenu />
        <button onClick={onHelp} className={iconBtn} title="Putar ulang tur panduan" aria-label="Panduan" data-tour="help">
          <CircleHelp size={15} />
        </button>
        <a href="#/" title="Beranda" aria-label="Beranda" className={iconBtn}>
          <Home size={15} />
        </a>
      </nav>
    </header>
  );
}
