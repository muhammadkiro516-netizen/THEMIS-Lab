import { pub } from "@/lib/base";
import { tt, useLang } from "@/lib/lang";

/** Kaki halaman, sama di Beranda dan Cara kerja. Sumber jadwal wajib terlihat (ODbL). */
export function Kaki() {
  useLang();
  return (
    <footer className="border-t border-line bg-white" data-no-i18n>
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:text-left">
        <img src={pub("themis-logo.png")} alt="THEMIS" className="h-6 w-auto" />
        <p className="max-w-2xl text-label text-muted">
          {tt("Prototipe. Isi kereta adalah simulasi. Jadwal KRL: ", "Prototype. Crowding is simulated. Train times: ")}
          <a className="underline" href="https://modahub.petakpeta.com" target="_blank" rel="noopener">ModaHub by PetakPeta</a>, ©{" "}
          <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>,{" "}
          <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>.
        </p>
      </div>
    </footer>
  );
}
