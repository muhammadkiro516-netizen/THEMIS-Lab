import { setLang, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";

export function LangSwitch({ className }: { className?: string }) {
  const lang = useLang();
  return (
    <div className={cn("flex shrink-0 rounded-full border border-line bg-white p-0.5", className)} role="group" aria-label="Bahasa / Language" data-no-i18n>
      {(["id", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          aria-label={l === "id" ? "ID, Bahasa Indonesia" : "EN, English"}
          className={cn("h-10 min-w-10 rounded-full px-2 text-label font-bold transition", lang === l ? "bg-primary text-white" : "text-muted hover:text-ink")}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
