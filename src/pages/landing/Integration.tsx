import { ArrowRight, Braces } from "lucide-react";
import { SectionHead } from "@/pages/landing/SectionHead";
import sample from "@/data/occupancySample.json";

const FIELDS: [string, string][] = [
  ["trainsetId", "kode rangkaian"],
  ["tripNumber", "nomor perjalanan KA"],
  ["timestamp", "waktu ukur (pintu tertutup di stasiun sebelumnya)"],
  ["phase", "fase perjalanan; saran hanya saat RUNNING"],
  ["cars[].car", "nomor gerbong 1–10"],
  ["cars[].status", "LEGA, SEDANG, PADAT, TIDAK_PASTI, atau TIDAK_PASTI_TIDAK_DISARANKAN"],
  ["cars[].occupancyPct", "persen terisi; null bila tidak pasti"],
  ["cars[].confidence", "keyakinan kamera 0–1"],
  ["cars[].locked", "true = kamera jenuh, gerbong tidak pernah disarankan"],
];

/** Contoh bentuk data untuk aplikasi operator. Angka contoh dibuat scripts/api-sample.mjs dari simulasi armada. */
export function Integration() {
  const excerpt = { ...sample, cars: sample.cars.slice(3, 6) };
  delete (excerpt as Record<string, unknown>)._catatan;
  const text = JSON.stringify(excerpt, null, 2).replace(/\[\n\s+\{/, "[\n    …,\n    {").replace(/\}\n\s+\]/, "},\n    …\n  ]");
  return (
    <section id="integrasi" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead title="Bisa masuk ke aplikasi yang sudah ada" desc="THEMIS cuma mengirim angka tiap gerbong. Aplikasi operator bisa langsung menampilkannya." />
        <details className="group mx-auto mt-8 max-w-5xl">
          <summary className="mx-auto flex min-h-12 w-fit cursor-pointer list-none items-center rounded-full bg-white px-6 text-body font-bold text-primary shadow-card">Lihat bentuk datanya</summary>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card min-w-0 rounded-[14px] p-6">
            <div className="flex items-center gap-2 font-display text-[17px] font-bold text-ink">
              <Braces size={18} className="text-primary" /> Isi data
            </div>
            <dl className="mt-3 grid sm:grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[14.5px]">
              {FIELDS.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="break-all font-mono text-[13.5px] font-semibold text-ink">{k}</dt>
                  <dd className="text-muted">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[14px] leading-relaxed text-muted">
              Diperbarui sekali per antarstasiun. Tanpa gambar dan tanpa data pribadi. Aturan tampilan sama dengan layar peron: angka
              tidak pasti tidak ditampilkan, gerbong terkunci tidak pernah disarankan.
            </p>
            <a
              href="/api/occupancy-sample.json"
              className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline"
            >
              Buka contoh lengkap (occupancy-sample.json) <ArrowRight size={15} />
            </a>
          </div>
          <figure className="min-w-0">
            <pre className="overflow-x-auto rounded-[14px] bg-[#0D1220] p-5 font-mono text-[13px] leading-relaxed text-white/90" aria-label="Contoh JSON">
              {text}
            </pre>
            <figcaption className="mt-2 text-[13.5px] text-muted">Cuplikan contoh · data simulasi armada THEMIS, bukan data operasional.</figcaption>
          </figure>
        </div>
        </details>
      </div>
    </section>
  );
}
