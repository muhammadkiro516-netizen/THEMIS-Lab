import { tt, useLang } from "@/lib/lang";

/**
 * Bab "Kamera di dalam gerbong": sistem kamera dari versi Lab, tetap dipakai sebagai salah satu sumber data.
 * Angka uji dari Lab Kamera di digital twin, 10 Desember 2026 (data simulasi, bukan kamera KRL sungguhan).
 */
export function Kamera() {
  useLang();
  const gambar: [string, string, string][] = [
    ["/fisheye-lantai.jpg", tt("Gambar kamera fisheye di plafon: hijau lantai yang terlihat, merah lantai yang tertutup orang. Tidak ada wajah yang dikenali.", "A ceiling fisheye frame: green is visible floor, red is floor covered by people. No face is recognised."), "CAM 1"],
    ["/fisheye-lacak.jpg", tt("Di pintu, kamera menghitung orang yang naik dan turun sebagai titik, bukan wajah.", "At the doors, the camera counts people getting on and off as dots, not faces."), tt("Pintu", "Doors")],
    ["/fisheye-cam1.jpg", tt("Empat kamera digabung menjadi satu peta lantai gerbong: merah berarti tertutup.", "Four cameras join into one floor map of the car: red means covered."), tt("Peta", "Map")],
  ];
  const tahap: [string, string][] = [
    [tt("Kamera fisheye plafon", "Ceiling fisheye cameras"), tt("Empat kamera per gerbong, lensa 180°, melihat seluruh lantai.", "Four per car, 180° lens, covering the whole floor.")],
    [tt("Luruskan lensa", "Unwarp the lens"), tt("Tiap titik gambar dipetakan ke satu titik lantai.", "Each pixel is mapped to one point on the floor.")],
    [tt("Pisahkan lantai", "Find the floor"), tt("Dibandingkan dengan gambar gerbong kosong. Piksel silau atau gelap ditandai tak terbaca.", "Compared with the empty car. Glare or dark pixels are marked unreadable.")],
    [tt("Gabung empat kamera", "Join four cameras"), tt("Tiap kamera menjaga zonanya, ditimbang menurut luas lantai sebenarnya.", "Each camera covers its zone, weighted by real floor area.")],
    [tt("Kepadatan dan keyakinan", "Fullness and confidence"), tt("200 orang = 100%. Keyakinan dari lantai yang terbaca dan mutu cahaya.", "200 people = 100%. Confidence from readable floor and light.")],
    [tt("Masuk ke perkiraan yang sama", "Into the same estimate"), tt("Angka kamera hanya dipakai bila keyakinan ≥ 0,5, bersama jawaban penumpang.", "Camera numbers count only when confidence ≥ 0.5, together with rider answers.")],
    [tt("Pembagian penumpang", "Sharing riders out"), tt("Mesin yang sama membagi penumpang ke beberapa pintu dan ke gerbong sebelah.", "The same engine shares riders over doors and into the next car.")],
    [tt("Saran dan pengumuman", "Advice and announcements"), tt("Satu kalimat untuk petugas, dua bahasa. THEMIS tidak pernah membuka pintu.", "One sentence for staff, in two languages. THEMIS never opens doors.")],
    [tt("Model AI berikutnya", "Next AI model"), tt("YOLOv8-seg dilatih dengan gambar sintetis dari kabin 3D ini.", "YOLOv8-seg trained on synthetic frames from this 3D cabin.")],
  ];
  const uji: [string, string, string, string][] = [
    [tt("Naik 0 → 60 orang", "Boarding 0 → 60"), "30%", "29,2%", "−0,8"],
    [tt("Naik 0 → 120 orang", "Boarding 0 → 120"), "60%", "64,6%", "+4,6"],
    [tt("Naik 0 → 160 orang", "Boarding 0 → 160"), "80%", "70,5%", "−9,5"],
    [tt("Naik 0 → 200 orang", "Boarding 0 → 200"), "100%", tt("≥75%, jenuh", "≥75%, saturated"), tt("kelas benar", "right class")],
    [tt("Turun 240 → 110 orang", "Alighting 240 → 110"), "55%", "58,7%", "+3,7"],
  ];
  const fix = (s: string) => (tt("id", "en") === "en" ? s.replace(/(\d),(\d)/g, "$1.$2") : s);
  return (
    <div data-no-i18n>
      <section className="pb-14 pt-6">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="max-w-3xl font-display text-[30px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{tt("Kamera di dalam gerbong", "Cameras inside the car")}</h2>
          <p className="mt-3 max-w-3xl text-[18px] text-muted">
            {tt(
              "Di gerbong yang punya kamera, THEMIS bisa membaca seberapa banyak lantai yang tertutup orang. Bukan wajah, bukan menghitung kepala. Saat ini sistem ini berjalan di kembaran digital 3D (Lab Kamera), belum di kereta sungguhan.",
              "Where a car has cameras, THEMIS can read how much floor is covered by people. Not faces, not counting heads. Today this runs in our 3D digital twin (Camera Lab), not yet on real trains.",
            )}
          </p>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            {gambar.map(([src, cap, tag]) => (
              <figure key={src} className="overflow-hidden rounded-[24px] bg-white shadow-card">
                <div className="relative aspect-square bg-black">
                  <img src={src} alt={cap} className="h-full w-full object-cover" loading="lazy" />
                  <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[13px] font-bold text-white">{tag}</span>
                </div>
                <figcaption className="p-4 text-[15px] leading-snug text-ink">{cap}</figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-2 text-[14px] text-muted">{tt("Gambar dari kabin 3D THEMIS, data simulasi.", "Images from the THEMIS 3D cabin, simulated data.")}</p>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h3 className="font-display text-[26px] font-extrabold">{tt("Sembilan langkah, dari gambar ke saran", "Nine steps, from picture to advice")}</h3>
          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {tahap.map(([t, d], i) => (
              <li key={t} className="rounded-[20px] bg-canvas p-4">
                <div className="tnum text-[14px] font-bold text-accent-ink">{String(i + 1).padStart(2, "0")}</div>
                <div className="mt-1 text-[17px] font-bold text-ink">{t}</div>
                <div className="mt-1 text-[15px] leading-snug text-muted">{d}</div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="min-w-0 rounded-[28px] bg-white p-6 shadow-card sm:p-8">
            <h3 className="font-display text-[24px] font-extrabold">{tt("Hasil uji di kembaran digital", "Test results in the digital twin")}</h3>
            <p className="mt-1 text-[15px] text-muted">{tt("10 Desember 2026, rata-rata enam sampel setelah penumpang berhenti bergerak, siang hari.", "10 December 2026, average of six samples after riders stopped moving, daytime.")}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[420px] text-[15px]">
                <thead>
                  <tr className="text-left text-[13.5px] text-muted">
                    <th className="pb-2 font-semibold">{tt("Kondisi", "Case")}</th>
                    <th className="pb-2 text-right font-semibold">{tt("Sebenarnya", "Truth")}</th>
                    <th className="pb-2 text-right font-semibold">{tt("Kamera", "Camera")}</th>
                    <th className="pb-2 text-right font-semibold">{tt("Selisih", "Gap")}</th>
                  </tr>
                </thead>
                <tbody>
                  {uji.map(([a, b, c, d]) => (
                    <tr key={a} className="border-t border-line">
                      <td className="py-2 text-ink">{a}</td>
                      <td className="tnum py-2 text-right">{b}</td>
                      <td className="tnum py-2 text-right font-bold">{fix(c)}</td>
                      <td className="tnum py-2 text-right text-muted">{fix(d)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[14px] text-muted">{tt("Target kami: selisih paling banyak 10 poin. Semua angka dari kembaran digital, bukan kamera KRL.", "Our target: a gap of at most 10 points. All numbers come from the digital twin, not KRL cameras.")}</p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="rounded-[24px] bg-primary p-6 text-white">
              <h3 className="font-display text-[22px] font-extrabold">{tt("Jujur saat tidak yakin", "Honest when unsure")}</h3>
              <p className="mt-2 text-[16px] leading-snug text-white/90">
                {tt(
                  "Lima kondisi diuji: siang, malam, silau, satu kamera tertutup, dan listrik padam. Bila keyakinan di bawah 0,5, gerbong ditandai “Belum pasti” dan angkanya tidak dipakai.",
                  "Five conditions were tested: day, night, glare, one camera blocked, and a power cut. When confidence falls below 0.5, the car is marked “Not sure” and its number is not used.",
                )}
              </p>
            </div>
            <div className="rounded-[24px] bg-white p-6 shadow-card">
              <h3 className="font-display text-[22px] font-extrabold">{tt("Batasnya, dan jalan keluarnya", "Its limit, and the way round it")}</h3>
              <p className="mt-2 text-[16px] leading-snug text-muted">
                {tt(
                  "Di atas sekitar 75%, lantai hampir tertutup semua, jadi kamera tidak bisa membedakan penuh dan sangat penuh. Di situ jawaban penumpang, laporan petugas, dan data beban kereta, bila kereta sudah mencatatnya, mengisi celahnya.",
                  "Above about 75% the floor is almost all covered, so a camera cannot tell full from very full. There, rider answers, officer reports and, if a train already records it, its load data fill the gap.",
                )}
              </p>
              <a href="#/dashboard" className="mt-4 inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-body font-bold text-white">
                {tt("Coba Lab Kamera di Uji Coba Digital (simulasi 3D)", "Try the Camera Lab in the Digital Test (3D simulation)")}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
