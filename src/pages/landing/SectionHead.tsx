export function SectionHead({ eyebrow, title, desc }: { eyebrow?: string; title: string; desc?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h2 className="mt-4 font-display text-display font-bold text-ink">{title}</h2>
      {desc && <p className="mx-auto mt-4 max-w-2xl text-body text-muted">{desc}</p>}
    </div>
  );
}
