import { matchPath, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { CampaignsIcon, DashboardIcon, StudentsIcon } from "./components/icons";
import CallDetailPage from "./pages/CallDetailPage";
import CampaignCreatePage from "./pages/CampaignCreatePage";
import CampaignDetailPage from "./pages/CampaignDetailPage";
import CampaignListPage from "./pages/CampaignListPage";
import DashboardPage from "./pages/DashboardPage";
import StudentDetailPage from "./pages/StudentDetailPage";
import StudentListPage from "./pages/StudentListPage";

const TITLES: { pattern: string; title: string }[] = [
  { pattern: "/dashboard", title: "Overview" },
  { pattern: "/students/:id", title: "Student profile" },
  { pattern: "/students", title: "Students" },
  { pattern: "/campaigns/new", title: "New campaign" },
  { pattern: "/campaigns/:id", title: "Campaign detail" },
  { pattern: "/campaigns", title: "Campaigns" },
  { pattern: "/calls/:id", title: "Call detail" },
];

function usePageTitle(): string {
  const location = useLocation();
  const match = TITLES.find((t) => matchPath({ path: t.pattern, end: true }, location.pathname));
  return match?.title ?? "CampusVoice AI";
}

function TopBar() {
  const title = usePageTitle();
  return (
    <header className="topbar">
      <span className="topbar-title">{title}</span>
      <span className="topbar-breadcrumb">Teacher Dashboard</span>
    </header>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <nav className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">CV</div>
          <div className="sidebar-brand-text">
            CampusVoice AI
            <small>Voice communication</small>
          </div>
        </div>

        <span className="sidebar-section-label">Main</span>
        <NavLink to="/dashboard" className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}>
          <DashboardIcon /> Overview
        </NavLink>
        <NavLink to="/students" className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}>
          <StudentsIcon /> Students
        </NavLink>
        <NavLink to="/campaigns" className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}>
          <CampaignsIcon /> Campaigns
        </NavLink>

        <div className="sidebar-footer">CampusVoice AI &middot; v1</div>
      </nav>

      <div className="main-column">
        <TopBar />
        <main className="app-content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/students" element={<StudentListPage />} />
            <Route path="/students/:id" element={<StudentDetailPage />} />
            <Route path="/campaigns" element={<CampaignListPage />} />
            <Route path="/campaigns/new" element={<CampaignCreatePage />} />
            <Route path="/campaigns/:id" element={<CampaignDetailPage />} />
            <Route path="/calls/:id" element={<CallDetailPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
