import { useState } from "react";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";
import hasil from "@/lib/palsu.json";

const nf = (x: number, id: boolean) => (id ? String(x).replace(".", ",") : String(x));

/** Bab "Kalau ada yang bohong": mencegah, mengecek, dan akibatnya. Angka dari scripts/palsu.mjs. */
export function Palsu() {
  const lang = useLang() as unknown as string;
  const id = lang !== "en";
  const [i, setI] = useState(3);
  const b = hasil.bohong[i], w = hasil.tunggu[3];
  const bars: [string, number, string][] = [
    [tt("Kalau semua jawaban dipercaya", "If every answer is trusted"), b.percaya.buruk, "bg-high"],
    [tt("Dengan aturan THEMIS", "With the THEMIS rule"), b.themis.buruk, "bg-primary"],
  ];
  const langkah: [string, string][] = [
    [tt("Petugas selalu datang", "An officer always comes"), tt("Panggilan tidak pernah diblokir, karena bisa saja nyata. Yang ditahan hanya bantuan besar, sampai petugas melihat sendiri.", "A call is never blocked, because it may be real. Only the big help waits until the officer has seen it.")],
    [tt("Banyak panggilan jadi satu kartu", "Many calls become one card"), tt("Panggilan dari tempat yang sama diperiksa dalam satu kunjungan. Penumpang lain tidak diberi tahu dulu, supaya tidak panik.", "Calls from the same place are checked in one visit. Other riders are not told yet, so nobody panics.")],
    [tt("Orang sakit tetap didahulukan", "Illness still comes first"), tt("Untuk orang sakit, operator bisa langsung mengirim tim medis tanpa menunggu.", "For illness, the operator can send the medical team at once, without waiting.")],
  ];
  const akibat: [string, string][] = [
    [tt("Salah tekan", "Pressed by mistake"), tt("Tidak apa-apa. Tinggal batalkan.", "No problem. Just cancel.")],
    [tt("Orangnya tidak ketemu", "Nobody was found"), tt("Tidak dihitung bohong. Mungkin ia sudah pergi.", "Not counted as made up. They may have left.")],
    [tt("Sengaja bohong, sekali", "Made up, once"), tt("Diberi tahu. Jawabannya soal kepadatan dihitung lebih kecil.", "They are told. Their answers about crowding count for less.")],
    [tt("Tiga kali dalam 90 hari", "Three times in 90 days"), tt("Jawabannya tidak dipakai lagi. Catatannya diserahkan ke keamanan stasiun.", "Their answers are no longer used. Station security gets the notes.")],
  ];
  return (
    <div data-no-i18n>
      <section className="pb-14 pt-6">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Kalau ada yang menjawab bohong?", "What if people lie?")}</h2>
          <p className="mt-3 max-w-2xl text-[18px] text-muted">{tt("Sepuluh atau dua puluh HP baru di gerbong yang sama dihitung satu suara. HP yang jawabannya sering cocok dihitung penuh.", "Ten or twenty new phones in the same car count as one voice. Phones whose answers often match count in full.")}</p>
          <div className="mt-7 rounded-[28px] bg-white p-6 shadow-card sm:p-8">
            <p className="text-[17px] font-bold">{tt("Berapa banyak jawaban yang sengaja bohong?", "How many answers are lies?")}</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group">
              {hasil.bohong.map((x, k) => (
                <button key={x.q} type="button" onClick={() => setI(k)} aria-pressed={k === i} className={cn("min-h-12 rounded-full px-5 text-body font-bold transition", k === i ? "bg-primary text-white" : "bg-tint text-ink hover:bg-line")}>{x.q ? tt(`${x.q * 10} dari 10`, `${x.q * 10} in 10`) : tt("Tidak ada", "None")}</button>
              ))}
            </div>
            <p className="mt-7 text-body text-muted">{tt("Kereta yang malah jadi lebih penuh", "Trains that end up fuller")}</p>
            <div className="mt-3 flex flex-col gap-5" aria-live="polite">
              {bars.map(([t, v, c]) => (
                <div key={t}>
                  <div className="flex items-baseline justify-between gap-4"><span className="text-[17px] font-semibold">{t}</span><b className="font-display text-[32px] font-extrabold tabular-nums">{nf(Math.round(v), id)}%</b></div>
                  <div className="mt-1 h-4 rounded-full bg-tint"><div className={cn("h-4 rounded-full transition-all duration-500", c)} style={{ width: `${Math.max(1.5, (v / 60) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-label text-muted">{tt(`Simulasi ${hasil.n.toLocaleString("id-ID")} kereta, 10 jawaban tiap kereta. Pembohongnya bersekongkol: semua bilang gerbong terpenuh itu lega. Kalau 3 dari 10 pembohong dulu pura-pura jujur, angkanya ${Math.round(b.sabar.buruk)}%.`, `Simulation of ${hasil.n.toLocaleString("en-US")} trains, 10 answers each. The liars work together: they all say the fullest car has room. If 3 in 10 liars first pretended to be honest, it is ${Math.round(b.sabar.buruk)}%.`)}</p>
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Kalau panggilan bantuannya palsu?", "What if a call for help is fake?")}</h2>
          <div className="mt-7 grid gap-4 lg:grid-cols-3">
            {langkah.map(([t, d]) => <div key={t} className="rounded-[24px] bg-canvas p-6"><h3 className="font-display text-[21px] font-extrabold">{t}</h3><p className="mt-2 text-[17px] text-muted">{d}</p></div>)}
          </div>
          <div className="mt-4 rounded-[28px] bg-primary p-6 text-white sm:p-8">
            <p className="text-[17px] font-semibold">{tt(`${w.palsu} panggilan palsu masuk, dan satu orang benar-benar butuh tolong. Ia menunggu:`, `${w.palsu} fake calls come in, and one person truly needs help. They wait:`)}</p>
            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              <div><p className="font-display text-[56px] font-extrabold leading-none">{nf(Math.round(w.satu.tengah), id)} {tt("menit", "minutes")}</p><p className="mt-2 text-[17px]">{tt("kalau dilayani satu per satu", "if calls are taken one by one")}</p></div>
              <div><p className="font-display text-[56px] font-extrabold leading-none">{nf(Math.round(w.tempat.tengah), id)} {tt("menit", "minute")}</p><p className="mt-2 text-[17px]">{tt("kalau disatukan menurut tempatnya", "if calls are grouped by place")}</p></div>
            </div>
            <p className="mt-6 text-label text-white/85">{tt(`Nilai tengah dari ${hasil.n.toLocaleString("id-ID")} simulasi: dua petugas, enam tempat, 3 menit tiap tempat. Pada 1 dari 10 kejadian, tunggunya lebih dari ${nf(Math.round(w.satu.p90), id)} dan ${nf(Math.round(w.tempat.p90), id)} menit.`, `Middle value of ${hasil.n.toLocaleString("en-US")} simulations: two officers, six places, 3 minutes each. In 1 of 10 cases the wait is longer than ${Math.round(w.satu.p90)} and ${Math.round(w.tempat.p90)} minutes.`)}</p>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Apa akibatnya?", "What happens next?")}</h2>
          <p className="mt-3 max-w-2xl text-[18px] text-muted">{tt("Petugas saja tidak cukup untuk mencap seseorang berbohong. Kepala shift harus setuju, dan penumpang boleh menyanggah.", "One officer cannot mark someone as lying. The shift lead must agree, and the rider can object.")}</p>
          <dl className="mt-7 rounded-[28px] bg-white p-3 shadow-card sm:p-6">
            {akibat.map(([t, d], k) => <div key={t} className={cn("grid gap-1 p-3 sm:grid-cols-[280px_1fr] sm:gap-6 sm:py-5", k && "border-t border-line")}><dt className="text-[18px] font-bold">{t}</dt><dd className="text-[17px] text-muted">{d}</dd></div>)}
          </dl>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[24px] bg-white p-6 shadow-card"><h3 className="font-display text-[21px] font-extrabold">{tt("Yang merasa tidak aman tidak pernah dicap bohong", "Feeling unsafe is never marked as a lie")}</h3><p className="mt-2 text-[17px] text-muted">{tt("Orang yang takut bisa saja sudah menjauh sebelum petugas datang. Laporannya juga tidak menuduh siapa pun; petugas yang memeriksa.", "A frightened person may have moved away before an officer arrives. The report accuses nobody either; officers check first.")}</p></div>
            <div className="rounded-[24px] bg-white p-6 shadow-card"><h3 className="font-display text-[21px] font-extrabold">{tt("Soal hukum, manusia yang memutuskan", "People decide on legal steps")}</h3><p className="mt-2 text-[17px] text-muted">{tt("Melaporkan kejahatan yang diketahui tidak terjadi bisa dipidana (Pasal 361 KUHP). Dilaporkan ke polisi atau tidak, itu keputusan operator, bukan AI.", "Reporting a crime you know did not happen can be punished (Article 361, Indonesian Criminal Code). Whether to go to the police is the operator’s choice, not the AI’s.")}</p></div>
          </div>
          <p className="mt-5 text-label text-muted">{tt("Batas 90 hari dan tiga kali adalah usul kami, dan perlu disetujui operator. Yang dicatat kode acak di HP, bukan nomor telepon atau nama.", "The limits of 90 days and three times are our proposal and need the operator’s approval. We keep a random code for the phone, never a phone number or a name.")}</p>
        </div>
      </section>
    </div>
  );
}
