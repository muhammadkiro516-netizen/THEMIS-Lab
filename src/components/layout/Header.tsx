import { pub } from "@/lib/base";
import { usePeron } from "@/three/peron/usePeron";
import { CircleHelp, Headset, Home, MonitorPlay, Pause, Play, Smartphone, Volume2, VolumeX } from "lucide-react";
import { useThemisStore, useStation } from "@/store/useThemisStore";
import { useVoice } from "@/store/useVoice";
import { JourneyBar } from "@/components/journey/JourneyBar";
import { A11yMenu } from "@/components/a11y/A11yMenu";
import { LangSwitch } from "@/components/ui/LangSwitch";
import { tt, useLang } from "@/lib/lang";

interface HeaderProps {
  onHelp: () => void;
  /** Navigasi situs sudah tampil di atasnya: logo dan pilihan bahasa tidak diulang. */
  underNav?: boolean;
}

const iconBtn =
  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-2.5 text-label font-semibold text-muted transition hover:border-primary/30 hover:text-ink";

export function Header({ onHelp, underNav = false }: HeaderProps) {
  useLang();
  const station = useStation();
  const peron = usePeron((s) => s.on);
  const isLive = useThemisStore((s) => s.isLive);
  const toggleLive = useThemisStore((s) => s.toggleLive);
  const voiceMode = useVoice((s) => s.mode);
  const setVoiceMode = useVoice((s) => s.setMode);
  const auto = voiceMode === "otomatis";
  const live = isLive ? tt("Jeda simulasi", "Pause the simulation") : tt("Lanjutkan simulasi", "Resume the simulation");
  const voice = auto ? tt("Matikan suara pengumuman", "Turn announcements off") : tt("Nyalakan suara pengumuman", "Turn announcements on");

  return (
    <header className="card relative z-30 flex min-h-16 shrink-0 items-center justify-between gap-3 overflow-visible rounded-xl px-3 py-1.5 sm:px-4" data-no-i18n>
      <div className="flex min-w-0 items-center gap-3">
        <a href="#/" title={tt("Beranda", "Home")} className={underNav ? "hidden" : "shrink-0"}>
          {/* HP sempit: hanya tanda oranye dari logo yang sama, supaya tidak tertimpa tombol. */}
          <img src={pub("themis-logo.png")} alt="THEMIS" className="h-6 w-auto max-[420px]:w-[21px] max-[420px]:object-cover max-[420px]:object-left sm:h-7" />
        </a>
        {!underNav && <span className="hidden h-6 w-px bg-line sm:block" />}
        <div className={underNav ? "min-w-0" : "hidden min-w-0 sm:block"}>
          <div className="truncate text-body font-semibold text-ink">{tt("Uji Coba Digital (simulasi 3D)", "Digital Test (3D simulation)")}</div>
          <div className="truncate text-label text-faint">{tt(`KRL 10 gerbong di ${station.name}`, `10-car train at ${station.name}`)}</div>
        </div>
        {!peron && <JourneyBar className="hidden xl:flex" compact />}
      </div>

      <nav className="flex shrink-0 items-center gap-1 sm:gap-1.5" aria-label={tt("Navigasi simulasi", "Simulation navigation")}>
        <button onClick={toggleLive} className={`${iconBtn} max-sm:hidden`} title={live} aria-label={live}>
          {isLive ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button onClick={() => setVoiceMode(auto ? "petugas" : "otomatis")} aria-pressed={auto} className={`${iconBtn} max-sm:hidden`} title={voice} aria-label={voice}>
          {auto ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
        <A11yMenu />
        <button onClick={onHelp} className={iconBtn} title={tt("Putar ulang panduan", "Replay the guide")} aria-label={tt("Panduan", "Guide")} data-tour="help">
          <CircleHelp size={15} />
        </button>
        {!underNav && <LangSwitch />}
        <a href="#/peron" title={tt("Layar peron", "Platform screen")} aria-label={tt("Layar peron", "Platform screen")} className={`${iconBtn} max-md:hidden`} data-tour="nav-peron">
          <MonitorPlay size={15} />
        </a>
        <a href={pub("pusat/index.html")} title={tt("Pusat Operasi", "Operations Centre")} aria-label={tt("Pusat Operasi", "Operations Centre")} className={iconBtn}>
          <Headset size={15} />
          <span className="hidden 2xl:inline">{tt("Pusat Operasi", "Operations Centre")}</span>
        </a>
        <a href={pub("app/index.html")} title={tt("Aplikasi penumpang", "Rider app")} aria-label={tt("Aplikasi penumpang", "Rider app")} className={iconBtn}>
          <Smartphone size={15} />
        </a>
        {/* Di layar HP logo sudah menjadi tombol Beranda; ikon rumah disembunyikan agar logo tidak tertimpa. */}
        <a href="#/" title={tt("Beranda", "Home")} aria-label={tt("Beranda", "Home")} className={`${iconBtn} max-sm:hidden`}>
          <Home size={15} />
        </a>
      </nav>
    </header>
  );
}
