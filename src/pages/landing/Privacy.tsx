import { Check, ShieldCheck } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";

/** Checklist Pasal 17 UU 27/2022 (PDP) dan PP 33/2026 — kajian awal tim, bukan pendapat hukum. */
const ITEMS = [
  {
    title: "Tujuan: keselamatan dan informasi lalu lintas kereta",
    text: "Kamera dipakai untuk menghitung kepadatan gerbong supaya penumpang tersebar lebih merata dan petugas bisa bertindak. Tidak untuk tujuan lain.",
  },
  {
    title: "Ada papan informasi CCTV di gerbong",
    text: "Setiap gerbong diberi stiker yang menjelaskan kamera beroperasi, untuk apa, dan ke mana bertanya. Contoh stiker ada di samping.",
  },
  {
    title: "Tidak mengidentifikasi orang",
    text: "Tidak ada pengenalan wajah, tidak ada pelacakan orang antargerbong atau antarperjalanan. Yang dihitung hanya seberapa penuh lantai.",
  },
  {
    title: "Gambar diolah di kereta, langsung jadi angka, tidak disimpan",
    text: "Gambar kamera diolah di perangkat dalam kereta. Yang keluar dari kereta hanya angka per gerbong (persen, status, keyakinan). Gambar tidak dikirim dan tidak disimpan.",
  },
];

export function Privacy() {
  return (
    <section id="privasi" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead
          eyebrow="Privasi & UU PDP"
          title="Kamera menghitung, tidak mengenali"
          desc="Checklist Pasal 17 UU 27/2022 tentang Pelindungan Data Pribadi dan PP 33/2026 untuk alat pengolah data visual di fasilitas pelayanan publik."
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <ul className="flex flex-col gap-3" aria-label="Checklist privasi">
            {ITEMS.map((it) => (
              <li key={it.title} className="card flex gap-3 rounded-[14px] p-5">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-low text-on-accent" aria-hidden>
                  <Check size={15} strokeWidth={3} />
                </span>
                <div>
                  <div className="font-display text-[17px] font-bold text-ink">{it.title}</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">{it.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <figure className="flex flex-col gap-3">
            <div
              className="rounded-[18px] border-[3px] border-[#0D1220] bg-[#FFD23F] p-6 text-[#0D1220] shadow-sm"
              role="img"
              aria-label="Contoh stiker: CCTV beroperasi, untuk menghitung kepadatan, tidak mengenali wajah, narahubung KAI Commuter 121"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck size={30} strokeWidth={2.4} aria-hidden />
                <span className="font-display text-[26px] font-bold leading-none">CCTV beroperasi</span>
              </div>
              <ul className="mt-4 flex flex-col gap-1.5 text-[17px] font-semibold leading-snug">
                <li>· untuk menghitung kepadatan</li>
                <li>· tidak mengenali wajah</li>
                <li>· narahubung KAI Commuter 121</li>
              </ul>
            </div>
            <figcaption className="text-[13.5px] leading-snug text-muted">Contoh stiker papan informasi di gerbong (rancangan tim).</figcaption>
          </figure>
        </div>
        <p className="mx-auto mt-8 max-w-3xl text-center text-[14px] text-muted">
          Kajian awal tim, bukan pendapat hukum. Penerapan nyata perlu ditinjau bagian hukum dan petugas pelindungan data operator.
        </p>
      </div>
    </section>
  );
}
