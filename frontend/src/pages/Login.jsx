import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, getToken, setSession } from "../api";
import { CollegeBrand, Icon } from "../icons";
import { COLLEGE } from "../college";
import { Spinner } from "../components";
import { AppBackground } from "@/components/app-background";
import { ModeToggle } from "@/components/mode-toggle";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FEATURES = [
  { icon: "classes", title: "Your class, at a glance", text: "Class tutors see the attendance, fees and calls of their own students." },
  { icon: "phone", title: "Automated parent calls", text: "Attendance and fee reminders that go out on their own, every day." },
  { icon: "sparkles", title: "AI call summaries", text: "Every conversation is transcribed and summarised for you." },
  { icon: "book", title: "Answers from your policies", text: "The assistant answers questions from your college's own documents." },
];

let gsiPromise;
function loadGoogleScript() {
  gsiPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { gsiPromise = null; reject(new Error("Could not load Google sign-in")); };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

const inputCls = "h-12 rounded-xl pl-11 text-[15px]";

export default function Login() {
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleClientId, setGoogleClientId] = useState(null);
  const googleBtn = useRef(null);

  const finish = (session) => {
    setSession(session);
    navigate("/", { replace: true });
  };

  // Show the Google button only when the backend has a client ID configured
  useEffect(() => {
    api.get("/auth/config").then((c) => setGoogleClientId(c?.google_client_id)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!googleClientId) return;
    loadGoogleScript()
      .then(() => {
        const gid = window.google.accounts.id;
        gid.initialize({
          client_id: googleClientId,
          callback: async ({ credential }) => {
            setBusy(true);
            setError("");
            try {
              finish(await api.post("/auth/google", { credential }));
            } catch (err) {
              setError(err.message);
              setBusy(false);
            }
          },
        });
        if (googleBtn.current) {
          googleBtn.current.innerHTML = "";
          gid.renderButton(googleBtn.current, {
            theme: resolvedTheme === "dark" ? "filled_black" : "outline", size: "large", shape: "pill", text: "continue_with",
            logo_alignment: "center", width: Math.min(googleBtn.current.offsetWidth || 360, 400),
          });
        }
      })
      .catch((err) => setError(err.message));
  }, [googleClientId, resolvedTheme]);

  if (getToken()) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      finish(await api.post("/auth/login", { login, password }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="relative grid min-h-svh grid-cols-1 overflow-hidden lg:grid-cols-[1.1fr_1fr]">
      <AppBackground />
      <ModeToggle className="absolute top-5 right-5 z-10" />

      {/* Hero */}
      <section className="relative hidden flex-col justify-between gap-9 px-14 py-12 lg:flex">
        <CollegeBrand size={48} />

        <div className="max-w-[520px] animate-rise">
          <span className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-[13px] font-semibold text-foreground/80 backdrop-blur-md">
            <span className="size-2 animate-ping-soft rounded-full bg-emerald-400 text-emerald-400" /> {COLLEGE.affiliation} · Est. {COLLEGE.established}
          </span>
          <h1 className="text-[clamp(38px,4.2vw,60px)] leading-[1.04] font-extrabold tracking-[-0.035em]">
            Every parent call,<br /><span className="text-gradient">handled with care.</span>
          </h1>
          <p className="mt-5 max-w-[460px] text-base leading-relaxed text-muted-foreground">
            CampusVoice calls parents and students about attendance, fees and notices, and gives you a summary of every call.
          </p>
          <blockquote className="mt-6 border-l-2 border-violet-500/50 pl-4 text-sm text-muted-foreground italic">
            “{COLLEGE.motto}” <span className="not-italic">— {COLLEGE.mottoBy}</span>
          </blockquote>
        </div>

        <VoiceOrb />

        <ul className="grid max-w-[470px] gap-3">
          {FEATURES.map((f, i) => (
            <li key={f.title} className="glass flex animate-rise items-start gap-3.5 rounded-2xl border px-4 py-3.5" style={{ animationDelay: `${0.1 + i * 0.08}s` }}>
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-violet-600 ring-1 ring-violet-500/20 dark:text-violet-200">
                <Icon name={f.icon} size={18} />
              </span>
              <div>
                <b className="mb-0.5 block text-sm">{f.title}</b>
                <span className="text-[13px] text-muted-foreground">{f.text}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <form
          onSubmit={submit}
          className="glass border-gradient w-full max-w-[440px] animate-in rounded-[28px] border px-6 pt-10 pb-7 duration-500 fade-in zoom-in-95 sm:px-9"
        >
          <div className="mb-7">
            <CollegeBrand size={40} className="mb-7 lg:hidden" />
            <h2 className="text-[28px] font-extrabold tracking-tight">Welcome back</h2>
            <p className="mt-1.5 text-muted-foreground">Sign in with the staff ID and password from your administrator</p>
          </div>

          {googleClientId && (
            <>
              <div className="flex min-h-11 justify-center [color-scheme:normal]" ref={googleBtn} />
              <div className="my-6 flex items-center gap-3.5 text-xs font-semibold text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                or sign in with your staff ID
              </div>
            </>
          )}

          <div className="mb-4 grid gap-2">
            <Label htmlFor="login" className="font-semibold">Staff ID or email</Label>
            <div className="group relative">
              <Icon name="teacher" size={18} className="pointer-events-none absolute top-1/2 left-4 z-10 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-violet-500" />
              <Input id="login" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="e.g. SNDP-T001"
                value={login} onChange={(e) => setLogin(e.target.value)} required autoFocus className={inputCls} />
            </div>
          </div>

          <div className="mb-4 grid gap-2">
            <Label htmlFor="password" className="font-semibold">Password</Label>
            <div className="group relative">
              <Icon name="lock" size={18} className="pointer-events-none absolute top-1/2 left-4 z-10 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-violet-500" />
              <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="••••••••"
                value={password} onChange={(e) => setPassword(e.target.value)} required className={`${inputCls} pr-12`} />
              <Button type="button" variant="ghost" size="icon-sm" className="absolute top-1/2 right-2 z-10 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
                <Icon name={showPassword ? "eyeOff" : "eye"} size={18} />
              </Button>
            </div>
          </div>

          {error && (
            <div role="alert" className="mb-4 flex animate-shake items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose-700 dark:text-rose-200">
              <Icon name="alert" size={18} />{error}
            </div>
          )}

          <Button type="submit" size="lg" disabled={busy} className="group/btn mt-1 h-12 w-full rounded-xl text-[15px]">
            {busy
              ? <><Spinner /> Signing in…</>
              : <>Sign in <Icon name="arrowRight" size={18} className="transition-transform group-hover/btn:translate-x-1" /></>}
          </Button>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Icon name="shield" size={14} /> Accounts are managed by your college administrator
          </p>
        </form>
      </section>
    </div>
  );
}

function VoiceOrb() {
  return (
    <div aria-hidden="true" className="absolute right-[7%] bottom-28 hidden size-[200px] 2xl:block">
      {[0, 1.2, 2.4].map((d) => (
        <div key={d} className="absolute inset-0 animate-ripple rounded-full border border-violet-400/40" style={{ animationDelay: `${d}s` }} />
      ))}
      <div className="absolute inset-[46px] flex animate-float items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#a78bfa,#6366f1_45%,#0e7490_100%)] shadow-[0_0_80px_rgb(124_92_255/0.65),inset_0_-10px_30px_rgb(0_0_0/0.25),inset_0_8px_20px_rgb(255_255_255/0.25)]">
        <div className="flex h-12 items-center gap-[5px]">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} className="block w-[5px] animate-bar rounded bg-white/90"
              style={{ height: i % 3 === 0 ? "80%" : i % 2 ? "100%" : "55%", animationDelay: `${(i % 5) * 0.11}s`, animationDuration: "0.9s" }} />
          ))}
        </div>
      </div>
    </div>
  );
}
