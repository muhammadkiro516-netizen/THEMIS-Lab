import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Eye } from "lucide-react";
import { CVD_LABEL, useA11y } from "@/store/useA11y";

/** Tiga filter SVG, disisipkan SEKALI di root. Matriks sama dengan mockup Isyarat Peron. */
export function CvdFilters() {
  const cvd = useA11y((s) => s.cvd);
  useEffect(() => {
    const root = document.getElementById("root");
    if (!root) return;
    root.style.filter = cvd === "normal" ? "" : `url(#cvd-${cvd})`;
    return () => {
      root.style.filter = "";
    };
  }, [cvd]);
  return (
    <>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden focusable="false">
        <filter id="cvd-protan" colorInterpolationFilters="linearRGB">
          <feColorMatrix type="matrix" values="0.152 1.053 -0.205 0 0  0.115 0.786 0.099 0 0  -0.004 -0.048 1.052 0 0  0 0 0 1 0" />
        </filter>
        <filter id="cvd-deutan" colorInterpolationFilters="linearRGB">
          <feColorMatrix type="matrix" values="0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0" />
        </filter>
        <filter id="cvd-gray">
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </svg>
    </>
  );
}

/** Banner kecil saat simulasi aktif (dirender di luar #root agar tidak ikut difilter). */
export function CvdBanner() {
  const cvd = useA11y((s) => s.cvd);
  const setCvd = useA11y((s) => s.setCvd);
  if (cvd === "normal" || typeof document === "undefined") return null;
  return createPortal(
    <div
      role="status"
      className="fixed bottom-3 left-1/2 z-[200] flex -translate-x-1/2 items-center gap-2 rounded-[10px] bg-[#121833] px-3 py-2 text-[13px] font-medium text-white shadow-xl"
    >
      <Eye size={14} aria-hidden />
      <span>
        Mode simulasi buta warna: <b>{CVD_LABEL[cvd]}</b>. Informasi tetap terbaca lewat segmen, ikon, dan tulisan.
      </span>
      <button onClick={() => setCvd("normal")} className="ml-1 rounded-[6px] bg-white/15 px-2 py-0.5 font-semibold hover:bg-white/25">
        Matikan
      </button>
    </div>,
    document.body,
  );
}
