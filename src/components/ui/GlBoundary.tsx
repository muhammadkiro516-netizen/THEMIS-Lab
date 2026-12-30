import { Component, type ReactNode } from "react";
import { tt } from "@/lib/lang";
import { markNoWebGL } from "@/lib/gl";

/**
 * Penjaga kanvas 3D. Tanpa ini, browser yang WebGL-nya mati (akselerasi perangkat keras dimatikan,
 * Lockdown Mode di iPhone, beberapa laptop kantor) membuat SELURUH halaman kosong. Dengan ini hanya
 * kotak 3D yang diganti pesan; teks, tombol, dan tampilan 2D tetap jalan.
 */
export class GlBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidCatch(e: unknown) {
    markNoWebGL();
    console.warn("THEMIS: 3D tidak bisa dibuka di browser ini", e);
  }
  render() {
    return this.state.err ? this.props.fallback : this.props.children;
  }
}

/** Pesan pengganti kotak 3D. `onTwoD` (opsional) membuka tampilan 2D yang tidak butuh WebGL. */
export function NoGl({ onTwoD }: { onTwoD?: () => void }) {
  return (
    <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-3 rounded-[14px] bg-tint p-6 text-center">
      <p className="max-w-md text-body font-semibold text-ink">
        {tt("Browser ini belum bisa menampilkan 3D (WebGL mati).", "This browser cannot show 3D right now (WebGL is off).")}
      </p>
      <p className="max-w-md text-label text-muted">
        {tt(
          "Nyalakan akselerasi perangkat keras atau buka di Chrome, Safari, atau Firefox terbaru.",
          "Turn on hardware acceleration, or open this page in a recent Chrome, Safari or Firefox.",
        )}
      </p>
      {onTwoD && (
        <button type="button" onClick={onTwoD} className="mt-1 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-label font-bold text-white">
          {tt("Lihat tampilan 2D", "Show the 2D view")}
        </button>
      )}
    </div>
  );
}

/** Penjaga halaman: bila sesuatu gagal, tampilkan pesan dan tombol muat ulang, bukan layar kosong. */
export class PageBoundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidCatch(e: unknown) {
    console.error("THEMIS:", e);
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas p-6 text-center">
        <p className="text-body font-semibold text-ink">{tt("Halaman ini gagal dimuat.", "This page could not load.")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => location.reload()} className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-label font-bold text-white">
            {tt("Muat ulang", "Reload")}
          </button>
          <a href="#/" onClick={() => setTimeout(() => location.reload(), 0)} className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-label font-bold text-primary shadow-card">
            {tt("Ke beranda", "Go to home")}
          </a>
        </div>
      </div>
    );
  }
}
