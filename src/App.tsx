import { lazy, Suspense, useEffect, useState } from "react";
import { Landing } from "@/pages/Landing";
import { CaraKerja } from "@/pages/CaraKerja";

// Dashboard (three.js, recharts) dimuat hanya saat dibuka — landing jadi ringan.
const Dashboard = lazy(() => import("@/pages/Dashboard").then((m) => ({ default: m.Dashboard })));

type Route = "landing" | "dashboard" | "cara-kerja";

function currentRoute(): Route {
  const h = window.location.hash;
  return h.startsWith("#/dashboard") ? "dashboard" : h.startsWith("#/cara-kerja") ? "cara-kerja" : "landing";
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

  return route === "dashboard" ? (
    <Suspense fallback={<div className="skeleton-shimmer h-dvh w-full" />}>
      <Dashboard />
    </Suspense>
  ) : route === "cara-kerja" ? (
    <CaraKerja />
  ) : (
    <Landing />
  );
}
