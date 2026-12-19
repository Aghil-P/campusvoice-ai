import {
  Activity, AlertCircle, ArrowRight, BookOpen, ChartLine, Check, Eye, EyeOff, LayoutDashboard, Lock, LogOut,
  Mail, Megaphone, Menu, Moon, Pencil, Phone, PhoneIncoming, PhoneOutgoing, Play, Plus, Search, ShieldCheck,
  Sparkles, Sun, Trash2, Upload, Users, Wallet, Zap, FileText, X, GraduationCap, School, KeyRound, UserCheck,
  UserX, Shuffle, Copy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { COLLEGE } from "./college";

const ICONS = {
  dashboard: LayoutDashboard,
  students: Users,
  campaign: Megaphone,
  phone: Phone,
  inbound: PhoneIncoming,
  outbound: PhoneOutgoing,
  bolt: Zap,
  book: BookOpen,
  logout: LogOut,
  mail: Mail,
  lock: Lock,
  eye: Eye,
  eyeOff: EyeOff,
  alert: AlertCircle,
  arrowRight: ArrowRight,
  chart: ChartLine,
  wallet: Wallet,
  check: Check,
  activity: Activity,
  sparkles: Sparkles,
  shield: ShieldCheck,
  menu: Menu,
  sun: Sun,
  moon: Moon,
  upload: Upload,
  trash: Trash2,
  play: Play,
  search: Search,
  plus: Plus,
  pencil: Pencil,
  file: FileText,
  close: X,
  teacher: GraduationCap,
  classes: School,
  key: KeyRound,
  userCheck: UserCheck,
  userX: UserX,
  shuffle: Shuffle,
  copy: Copy,
};

/** Named icon (lucide-react under the hood), so pages can refer to icons by a short name. */
export function Icon({ name, size = 18, className = "" }) {
  const I = ICONS[name] || Sparkles;
  return <I width={size} height={size} strokeWidth={1.9} className={cn("shrink-0", className)} aria-hidden="true" />;
}

/** Animated voice-wave brand mark. */
export function Logo({ size = 36 }) {
  const bars = [0.22, 0.34, 0.44, 0.34, 0.22];
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center gap-[2.5px] rounded-[30%] bg-brand shadow-[0_6px_20px_-4px_rgb(124_92_255/0.6),inset_0_1px_0_rgb(255_255_255/0.35)]"
      style={{ width: size, height: size }}
    >
      {bars.map((h, i) => (
        <i key={i} className="block w-[10%] animate-bar rounded bg-white" style={{ height: `${h * 100}%`, animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

/** Logo + wordmark. */
export function Brand({ size = 34, className = "" }) {
  return (
    <div className={cn("flex items-center gap-3 text-[17px] font-bold tracking-tight", className)}>
      <Logo size={size} />
      <span className="truncate">CampusVoice <b className="text-gradient font-extrabold">AI</b></span>
    </div>
  );
}

/** The college emblem, cropped to its circle from the logo file. */
export function CollegeLogo({ size = 36, className = "" }) {
  return (
    <span
      role="img"
      aria-label={`${COLLEGE.name} logo`}
      className={cn("inline-block shrink-0 rounded-full bg-white bg-no-repeat shadow-[0_4px_14px_-4px_rgb(30_41_120/0.5)] ring-1 ring-black/5", className)}
      style={{ width: size, height: size, backgroundImage: `url(${COLLEGE.logo})`, backgroundSize: "385%", backgroundPosition: "50% 44.5%" }}
    />
  );
}

/** College emblem + name, with the product name underneath. */
export function CollegeBrand({ size = 36, className = "" }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <CollegeLogo size={size} />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-[15px] font-extrabold tracking-tight">{COLLEGE.name}</div>
        <div className="truncate text-[11.5px] font-semibold text-muted-foreground">
          {COLLEGE.place} · CampusVoice <b className="text-gradient">AI</b>
        </div>
      </div>
    </div>
  );
}
