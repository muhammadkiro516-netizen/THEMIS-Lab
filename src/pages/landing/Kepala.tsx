import { SiteNav } from "@/components/layout/SiteNav";

/**
 * Kepala halaman Beranda dan Cara kerja: navigasi atas yang sama di semua halaman
 * (logo · Aplikasi Penumpang · Pusat Operasi · Uji Coba Digital · Cara Kerja · Tur · bahasa).
 * Tombol "Coba aplikasinya" tetap muncul sesudah digulir di layar lebar.
 */
export function Kepala({ page }: { page: "home" | "how" }) {
  return <SiteNav active={page === "home" ? "home" : "cara"} mode="fixed" cta={page === "home"} />;
}
