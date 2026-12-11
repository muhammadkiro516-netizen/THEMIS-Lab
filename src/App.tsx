import { lazy, Suspense, useEffect, useState } from "react";
import { Landing } from "@/pages/Landing";
import "@/store/useOps"; // persetujuan & akses penuh berlaku di semua halaman
import { CvdBanner, CvdFilters } from "@/components/a11y/CvdFilters";

// Halaman berat (three.js, recharts) dimuat hanya saat dibuka — landing jadi ringan.
const Dashboard = lazy(() => import("@/pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const Peron = lazy(() => import("@/pages/Peron").then((m) => ({ default: m.Peron })));
const Kendali = lazy(() => import("@/pages/Kendali").then((m) => ({ default: m.Kendali })));
const Uji = lazy(() => import("@/pages/Uji").then((m) => ({ default: m.Uji })));

type Route = "landing" | "dashboard" | "peron" | "kendali" | "uji";

function currentRoute(): Route {
  const h = window.location.hash;
  if (h.startsWith("#/dashboard")) return "dashboard";
  if (h.startsWith("#/peron")) return "peron";
  if (h.startsWith("#/kendali")) return "kendali";
  if (h.startsWith("#/uji")) return "uji";
  return "landing";
}

export default function App() {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onHash = () => {
      setRoute(currentRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const fallback = <div className="skeleton-shimmer h-dvh w-full" />;
  let page;
  switch (route) {
    case "dashboard":
      page = <Dashboard />;
      break;
    case "peron":
      page = <Peron />;
      break;
    case "kendali":
      page = <Kendali />;
      break;
    case "uji":
      page = <Uji />;
      break;
    default:
      page = <Landing />;
  }
  return (
    <>
      <CvdFilters />
      <CvdBanner />
      {route === "landing" ? page : <Suspense fallback={fallback}>{page}</Suspense>}
    </>
  );
}
