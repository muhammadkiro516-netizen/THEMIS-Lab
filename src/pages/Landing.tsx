import { Hero } from "@/pages/landing/Hero";
import { Pintu } from "@/pages/landing/Pintu";
import { Bukti } from "@/pages/landing/Bukti";
import { Fitur } from "@/pages/landing/Fitur";
import { Kepala } from "@/pages/landing/Kepala";
import { Kaki } from "@/pages/landing/Kaki";

/** Beranda: janji, pintu, bukti. Semua penjelasan ada di halaman Cara kerja. */
export function Landing() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Kepala page="home" />
      <main>
        <Hero />
        <Pintu />
        <Fitur />
        <Bukti />
      </main>
      <Kaki />
    </div>
  );
}
