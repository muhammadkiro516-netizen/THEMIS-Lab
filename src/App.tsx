import { lazy, Suspense, useEffect, useState } from "react";
import { Landing } from "@/pages/Landing";

// Dashboard (three.js, recharts) dimuat hanya saat dibuka — landing jadi ringan.
const Dashboard = lazy(() => import("@/pages/Dashboard").then((m) => ({ default: m.Dashboard })));

type Route = "landing" | "dashboard";

function currentRoute(): Route {
  return window.location.hash.startsWith("#/dashboard") ? "dashboard" : "landing";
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
  ) : (
    <Landing />
  );
}
