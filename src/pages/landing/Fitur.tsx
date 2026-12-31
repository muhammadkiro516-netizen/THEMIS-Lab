import { pub } from "@/lib/base";
import { Accessibility, Activity, BellRing, Cctv, Clock, Headset, LayoutGrid, Megaphone, MonitorSmartphone, ScanEye, ShieldCheck, Shuffle, Smartphone, Timer, TrainFront, Users } from "lucide-react";
import { tt, useLang } from "@/lib/lang";

/** Semua fitur THEMIS dalam satu daftar, masing-masing dengan tautan ke tempatnya. Tidak ada yang disembunyikan. */
export function Fitur() {
  useLang();
  const app = pub("app/index.html"), ops = pub("pusat/index.html"), how = (b: string) => `#/cara-kerja?bab=${b}`;
  const all: [typeof Smartphone, string, string, string][] = [
    [Smartphone, tt("Tempat berdiri di peron", "Where to stand"), tt("Satu kalimat, dibacakan, tanpa instal dan tanpa akun.", "One line, read aloud, no install, no account."), app],
    [Shuffle, tt("Meratakan isi kereta", "Evening out the train"), tt("Ajakan pindah ke gerbong sebelah, dengan kuota.", "Invitations to the next car, with quotas."), how("rata")],
    [TrainFront, tt("Kalau semua penuh", "When all is full"), tt("Berhenti menyuruh pindah, panggil petugas.", "Stop asking people to move, call staff."), how("rata")],
    [Cctv, tt("Kamera di gerbong", "Cameras in the car"), tt("Empat kamera fisheye membaca lantai, bukan wajah.", "Four fisheye cameras read floor, not faces."), how("kamera")],
    [ScanEye, tt("Lab Kamera dan kembaran digital 3D", "Camera Lab and 3D digital twin"), tt("Di Uji Coba Digital: kabin 3D, lima kondisi kamera, uji akurasi.", "In the Digital Test: 3D cabin, five camera conditions, accuracy tests."), "#/dashboard"],
    [MonitorSmartphone, tt("Isyarat Peron", "Platform Cue"), tt("Layar peron menunjukkan gerbong yang lega sebelum kereta tiba.", "Platform screens show roomy cars before the train arrives."), "#/peron"],
    [Headset, tt("Pusat Operasi", "Operations Centre"), tt("Banyak kereta sekaligus. AI bekerja, orang memutuskan.", "Many trains at once. AI works, people decide."), ops],
    [Megaphone, tt("Pengumuman dua bahasa", "Two-language announcements"), tt("Satu kalimat untuk petugas, Indonesia dan Inggris, dengan suara.", "One sentence for staff, Indonesian and English, with voice."), "#/dashboard"],
    [Accessibility, tt("Bantuan disabilitas", "Disability help"), tt("Minta tolong naik, antrean bantuan petugas, kartu untuk Tuli.", "Help to board, a staff help queue, cards for Deaf riders."), app],
    [Timer, tt("Pengaman waktu berhenti", "Dwell-time safeguard"), tt("Info gerbong dimatikan bila kereta jadi lebih lama berhenti.", "Car info pauses if trains start stopping longer."), "#/dashboard"],
    [BellRing, tt("Peringatan dan riwayat", "Warnings and activity log"), tt("Setiap peringatan dan tindakan AI tercatat dan bisa dibatalkan.", "Every warning and AI action is logged and can be undone."), ops],
    [ShieldCheck, tt("Tahan laporan palsu", "Resists false reports"), tt("HP baru dihitung satu suara, panggilan tidak pernah diblokir.", "New phones count as one voice; help calls are never blocked."), how("palsu")],
    [Clock, tt("Jadwal KRL asli", "Real KRL timetable"), tt("84 stasiun, 7 lintas, GAPEKA 2026.", "84 stations, 7 lines, 2026 timetable."), how("jadwal")],
    [Activity, tt("Catatan beban per gerbong", "Load record per car"), tt("30 hari beban tiap gerbong, untuk memilih roda yang diukur dulu.", "30 days of load per car, to choose which wheels to measure first."), ops],
    [Users, tt("Tiga bahasa, banyak cara", "Three languages, many modes"), tt("Indonesia, Inggris, Mandarin. Teks besar, kontras, suara, getar.", "Indonesian, English, Chinese. Large text, contrast, voice, vibration."), app],
    [LayoutGrid, tt("Bukti dan privasi", "Proof and privacy"), tt("Simulasi terbuka, tanpa wajah, tanpa lacak lokasi.", "Open simulations, no faces, no location tracking."), how("bukti")],
  ];
  return (
    <section className="bg-white py-16 sm:py-24" data-no-i18n>
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="text-center font-display text-[30px] font-extrabold tracking-tight text-ink sm:text-[40px]">{tt("Semua yang ada di THEMIS", "Everything in THEMIS")}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-[18px] text-muted">{tt("Dari versi Lab sampai sekarang. Ketuk satu untuk mencobanya.", "From the Lab version to today. Tap one to try it.")}</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {all.map(([I, t, d, href]) => (
            <li key={t}>
              <a href={href} className="flex h-full min-h-[148px] flex-col gap-2 rounded-[22px] bg-canvas p-5 transition hover:-translate-y-0.5 hover:bg-tint">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-primary"><I size={22} aria-hidden /></span>
                <span className="text-[17px] font-bold leading-tight text-ink">{t}</span>
                <span className="text-[15px] leading-snug text-muted">{d}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
