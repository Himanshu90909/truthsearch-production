import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { useEffect, useState } from "react";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Playground from "./pages/Playground";
import Portfolio from "./pages/Portfolio";
import Resume from "./pages/Resume";

// Views are reachable three ways each so they work on any host:
//   /app, /research             (when the host rewrites SPAs to index.html)
//   /?view=app                  (query string, any static host)
//   /#app                       (hash, no server routing at all — the default
//                                links on the portfolio page use this)
function viewFromUrl(): "app" | "playground" | "resume" | "portfolio" {
  const { hash, search, pathname } = window.location;
  const hashView = String(hash || "").replace("#", "").replace(/\/+$/, "").toLowerCase();
  const queryView = new URLSearchParams(search || "").get("view");
  const path = pathname.replace(/\/+$/, "");

  if (hashView === "playground" || queryView === "playground" || path.endsWith("/playground")) return "playground";
  if (hashView === "app" || hashView === "research" || queryView === "app" || path.endsWith("/app") || path.endsWith("/research")) return "app";
  if (hashView === "resume" || queryView === "resume" || path.endsWith("/resume")) return "resume";
  return "portfolio";
}

function Router() {
  // Sync the view with URL changes. Hash navigation fires `hashchange` even
  // when a router would skip a re-render, which keeps the gate honest.
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((tick) => tick + 1);
    window.addEventListener("hashchange", bump);
    window.addEventListener("popstate", bump);
    return () => {
      window.removeEventListener("hashchange", bump);
      window.removeEventListener("popstate", bump);
    };
  }, []);
  useLocation(); // also re-render on wouter navigations

  const view = viewFromUrl();
  if (view === "playground") return <Playground />;
  if (view === "app") return <Home />;
  if (view === "resume") return <Resume />;

  return (
    <Switch>
      <Route path={"/"} component={Portfolio} />
      <Route path={"/truthsearch-production/"} component={Portfolio} />
      <Route path={"/truthsearch-production"} component={Portfolio} />
      <Route path={"/resume"} component={Resume} />
      <Route path={"/resume/"} component={Resume} />
      <Route path={"/app"} component={Home} />
      <Route path={"/research"} component={Home} />
      <Route path={"/playground"} component={Playground} />
      <Route path={"/playground/"} component={Playground} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={Portfolio} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
