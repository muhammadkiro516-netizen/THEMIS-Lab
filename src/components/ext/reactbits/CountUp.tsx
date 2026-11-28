import { useEffect, useRef } from "react";
import { useInView, useMotionValue, useSpring } from "motion/react";

/**
 * React Bits — Count Up (https://reactbits.dev/text-animations/count-up)
 * Versi TS: angka "berjalan" menuju nilai baru. Di dashboard ini membuat
 * perubahan data tiap 4 detik terbaca sebagai pergerakan, bukan lompatan.
 */
interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  decimals?: number;
  suffix?: string;
  separator?: string;
  className?: string;
}

export function CountUp({ to, from = 0, duration = 1, decimals = 0, suffix = "", separator = ".", className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const value = useMotionValue(from);
  const damping = 20 + 40 * (1 / duration);
  const stiffness = 100 * (1 / duration);
  const spring = useSpring(value, { damping, stiffness });
  const inView = useInView(ref, { once: true, margin: "0px" });

  const format = (n: number) => {
    const fixed = n.toFixed(decimals);
    const [int, dec] = fixed.split(".");
    const withSep = int.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
    return (dec ? `${withSep},${dec}` : withSep) + suffix;
  };

  useEffect(() => {
    if (ref.current) ref.current.textContent = format(from);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (inView) value.set(to);
  }, [inView, to, value]);

  useEffect(
    () =>
      spring.on("change", (v) => {
        if (ref.current) ref.current.textContent = format(v);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spring, decimals, suffix],
  );

  return <span ref={ref} className={className} />;
}
