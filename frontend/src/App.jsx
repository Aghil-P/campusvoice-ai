import { Fragment, useEffect, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, matchPath, useLocation, useNavigate } from "react-router-dom";
import { api, getToken, getUser, isAdmin, saveUser, setToken } from "./api";
import { CollegeBrand, CollegeLogo, Icon } from "./icons";
import { ConfirmProvider } from "./components";
import { AppBackground } from "@/components/app-background";
import { ModeToggle } from "@/components/mode-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import StudentDetail from "./pages/StudentDetail";
import Campaigns from "./pages/Campaigns";
import CampaignDetail from "./pages/CampaignDetail";
import Calls from "./pages/Calls";
import CallDetail from "./pages/CallDetail";
import Rules from "./pages/Rules";
import Knowledge from "./pages/Knowledge";
import Teachers from "./pages/Teachers";
import Classes from "./pages/Classes";

const NAV = [
  { to: "/", label: "Dashboard", icon: "dashboard", end: true },
  { to: "/students", label: "Students", icon: "students" },
  { to: "/classes", label: "Classes", icon: "classes" },
  { to: "/campaigns", label: "Campaigns", icon: "campaign" },
  { to: "/calls", label: "Call History", icon: "phone" },
  { to: "/knowledge", label: "Knowledge Base", icon: "book" },
  { to: "/teachers", label: "Teachers", icon: "teacher", admin: true },
  { to: "/rules", label: "Automation", icon: "bolt", admin: true },
];

const DETAIL_LABELS = { students: "Student", campaigns: "Campaign", calls: "Call" };

function initials(name = "") {
  return name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
}

function NavGroup({ label, items }) {
  const { pathname } = useLocation();
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-[11px] font-bold tracking-[0.12em] uppercase opacity-70">{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-1">
          {items.map((n) => {
            const active = !!matchPath({ path: n.to, end: !!n.end }, pathname);
            return (
              <SidebarMenuItem key={n.to}>
                <SidebarMenuButton
                  asChild
                  isActive={active}
                  tooltip={n.label}
                  className="relative h-10 rounded-xl px-3 font-semibold transition-all duration-200 data-[active=true]:bg-brand-soft data-[active=true]:text-foreground data-[active=true]:shadow-[inset_0_0_0_1px_rgb(139_92_246/0.28),0_10px_24px_-14px_rgb(124_92_255/0.8)] [&>svg]:size-[18px]"
                >
                  <NavLink to={n.to} end={n.end}>
                    {active && <span className="absolute top-2 bottom-2 -left-1 w-[3px] rounded-full bg-brand group-data-[collapsible=icon]:hidden" />}
                    <Icon name={n.icon} size={18} className={active ? "text-violet-600 dark:text-violet-300" : ""} />
                    <span>{n.label}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function AppSidebar({ user, onLogout }) {
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  useEffect(() => { if (isMobile) setOpenMobile(false); }, [pathname]);
  const admin = isAdmin(user);
  const roleLabel = admin ? "Administrator" : user.classes?.length ? `Tutor · ${user.classes.map((c) => c.name).join(", ")}` : "Teacher";

  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="px-3 pt-4 pb-2">
        <Link to="/" className="flex items-center gap-3 overflow-hidden group-data-[collapsible=icon]:justify-center">
          <span className="min-w-0 group-data-[collapsible=icon]:hidden"><CollegeBrand size={38} /></span>
          <span className="hidden group-data-[collapsible=icon]:block"><CollegeLogo size={30} /></span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-1">
        <NavGroup label="Workspace" items={NAV.filter((n) => !n.admin)} />
        {admin && <NavGroup label="Administration" items={NAV.filter((n) => n.admin)} />}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <div className="flex items-center gap-2.5 rounded-xl border border-sidebar-border bg-white/40 p-2 dark:bg-white/[0.04] group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
          <Avatar className="size-9 ring-2 ring-violet-500/25">
            {user.picture && <AvatarImage src={user.picture} alt="" referrerPolicy="no-referrer" />}
            <AvatarFallback className="bg-brand text-xs font-bold text-white">{initials(user.name || user.email)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <b className="truncate text-[13px] text-foreground">{user.name || "Teacher"}</b>
            <span className="truncate text-xs text-muted-foreground" title={roleLabel}>{roleLabel}</span>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={onLogout} aria-label="Log out" className="group-data-[collapsible=icon]:hidden">
                <Icon name="logout" size={16} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Log out</TooltipContent>
          </Tooltip>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function Crumbs() {
  const { pathname } = useLocation();
  const [section, id] = pathname.split("/").filter(Boolean);
  const nav = NAV.find((n) => n.to === `/${section || ""}`) || NAV[0];
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden sm:inline-flex">
          <BreadcrumbLink asChild><Link to="/">SNDPYSS College</Link></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="hidden sm:block" />
        {id ? (
          <Fragment>
            <BreadcrumbItem><BreadcrumbLink asChild><Link to={nav.to}>{nav.label}</Link></BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage className="font-semibold">{DETAIL_LABELS[section] || "Details"} #{id}</BreadcrumbPage></BreadcrumbItem>
          </Fragment>
        ) : (
          <BreadcrumbItem><BreadcrumbPage className="font-semibold">{nav.label}</BreadcrumbPage></BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

let profileRefreshed = false;

function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(getUser);
  // Refresh the profile once per page load, so role and class changes made by an admin show up
  useEffect(() => {
    if (profileRefreshed) return;
    profileRefreshed = true;
    api.get("/auth/me").then((me) => {
      if (!me) return;
      saveUser(me);
      setUser(getUser());
    }).catch(() => {});
  }, []);

  const logout = () => {
    setToken(null);
    window.google?.accounts?.id?.disableAutoSelect();
    navigate("/login");
  };

  return (
    <SidebarProvider>
      <AppBackground grid="70% 0%" />
      <AppSidebar user={user} onLogout={logout} />
      <SidebarInset className="min-w-0 bg-transparent">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 backdrop-blur-2xl sm:px-6 md:top-2 md:mt-2 md:mr-2 md:rounded-2xl md:border md:shadow-card">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="h-5 data-[orientation=vertical]:h-5" />
          <Crumbs />
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 lg:inline-flex dark:text-emerald-300">
              <i className="size-1.5 animate-ping-soft rounded-full bg-current" /> Assistant online
            </span>
            <ModeToggle />
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1280px] px-4 pt-7 pb-14 sm:px-6 lg:px-10">
          <div className="animate-rise" key={location.pathname}>{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function Protected({ children, admin }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  if (admin && !isAdmin()) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const page = (el) => <Protected>{el}</Protected>;
  const adminPage = (el) => <Protected admin>{el}</Protected>;
  return (
    <ConfirmProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={page(<Dashboard />)} />
        <Route path="/students" element={page(<Students />)} />
        <Route path="/students/:id" element={page(<StudentDetail />)} />
        <Route path="/campaigns" element={page(<Campaigns />)} />
        <Route path="/campaigns/:id" element={page(<CampaignDetail />)} />
        <Route path="/calls" element={page(<Calls />)} />
        <Route path="/calls/:id" element={page(<CallDetail />)} />
        <Route path="/classes" element={page(<Classes />)} />
        <Route path="/teachers" element={adminPage(<Teachers />)} />
        <Route path="/rules" element={adminPage(<Rules />)} />
        <Route path="/knowledge" element={page(<Knowledge />)} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </ConfirmProvider>
  );
}
