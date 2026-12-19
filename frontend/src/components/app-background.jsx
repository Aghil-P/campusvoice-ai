import { cn } from "@/lib/utils";

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/**
 * Fixed, theme-aware atmosphere behind every screen: drifting aurora blobs,
 * a masked grid, film grain and a vignette. Colours come from CSS variables.
 */
export function AppBackground({ className, grid = "35% 30%" }) {
  const mask = `radial-gradient(ellipse 70% 60% at ${grid}, #000 25%, transparent 80%)`;
  return (
    <div aria-hidden="true" className={cn("pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background", className)}>
      <div className="absolute inset-0 blur-[90px]" style={{ opacity: "var(--aurora-opacity)" }}>
        <span className="absolute -top-56 -left-40 size-[680px] animate-drift rounded-full" style={{ background: "var(--aurora-1)" }} />
        <span className="absolute -bottom-72 left-[30%] size-[560px] animate-drift rounded-full [animation-delay:-7s]" style={{ background: "var(--aurora-2)" }} />
        <span className="absolute top-[8%] -right-32 size-[460px] animate-drift rounded-full opacity-80 [animation-delay:-14s]" style={{ background: "var(--aurora-3)" }} />
      </div>
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "linear-gradient(var(--grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--grid-line) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      />
      <div className="absolute inset-0 mix-blend-overlay" style={{ backgroundImage: NOISE, opacity: "var(--noise-opacity)" }} />
      <div className="absolute inset-0" style={{ background: "var(--vignette)" }} />
    </div>
  );
}
