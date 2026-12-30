import { getLang, onLang } from "@/lib/lang";
import { EN, EN_RE } from "@/lib/en";

/**
 * Bahasa Inggris untuk seluruh situs tanpa menyentuh komponen satu per satu.
 * Komponen lama tetap menulis bahasa Indonesia; pengamat DOM ini menggantinya
 * lewat kamus, dan mengembalikannya saat bahasa diganti lagi.
 * Bagian dengan `data-no-i18n` sudah dwibahasa sendiri (memakai `tt`).
 */
const ATTRS = ["title", "aria-label", "alt", "placeholder"];
const SKIP = "[data-no-i18n],script,style,code";
const orig = new WeakMap<Text, { id: string; en: string }>();
const origAttr = new WeakMap<Element, Record<string, { id: string; en: string }>>();
export const missing = new Set<string>();

function toEn(s: string): string | null {
  const t = s.trim();
  if (!/[A-Za-z]{2}/.test(t)) return null;
  let r = EN[t];
  if (r === undefined)
    for (const [re, f] of EN_RE) {
      const m = t.match(re);
      if (m) {
        r = f(...m.slice(1));
        break;
      }
    }
  if (r === undefined) {
    if (import.meta.env.DEV) missing.add(t);
    return null;
  }
  return s.replace(t, () => r);
}
function text(n: Text) {
  if (n.parentElement?.closest(SKIP)) return;
  const v = n.nodeValue ?? "";
  const o = orig.get(n);
  if (o && v === o.en) return;
  const en = toEn(v);
  if (en === null || en === v) return;
  orig.set(n, { id: v, en });
  n.nodeValue = en;
}
function attrs(e: Element) {
  if (e.closest(SKIP)) return;
  for (const a of ATTRS) {
    const v = e.getAttribute(a);
    if (!v) continue;
    const all = origAttr.get(e) ?? {};
    if (all[a]?.en === v) continue;
    const en = toEn(v);
    if (en === null || en === v) continue;
    all[a] = { id: v, en };
    origAttr.set(e, all);
    e.setAttribute(a, en);
  }
}
function walk(root: Node, back = false) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = root; n; n = w.nextNode()) {
    if (n.nodeType === 3) {
      const o = orig.get(n as Text);
      if (!back) text(n as Text);
      else if (o && n.nodeValue === o.en) n.nodeValue = o.id;
    } else if (n.nodeType === 1) {
      if (!back) attrs(n as Element);
      else {
        const all = origAttr.get(n as Element);
        if (all) for (const [a, o] of Object.entries(all)) if ((n as Element).getAttribute(a) === o.en) (n as Element).setAttribute(a, o.id);
      }
    }
  }
}

export function startI18n() {
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") text(m.target as Text);
      else if (m.type === "attributes") attrs(m.target as Element);
      else m.addedNodes.forEach((n) => walk(n));
    }
  });
  const apply = () => {
    obs.disconnect();
    if (getLang() === "en") {
      walk(document.body);
      obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    } else walk(document.body, true);
    document.title = getLang() === "en" ? "THEMIS: know where to stand before your train arrives" : "THEMIS: tahu harus berdiri di mana sebelum kereta tiba";
  };
  onLang(() => requestAnimationFrame(apply));
  apply();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__i18n = missing;
}
