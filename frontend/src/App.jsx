import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { getToken, setToken } from "./api";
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

function Layout({ children }) {
  const navigate = useNavigate();
  const logout = () => {
    setToken(null);
    navigate("/login");
  };
  return (
    <div className="layout">
      <aside className="sidebar">
        <h2>CampusVoice AI</h2>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/students">Students</NavLink>
          <NavLink to="/campaigns">Campaigns</NavLink>
          <NavLink to="/calls">Call History</NavLink>
          <NavLink to="/rules">Automation</NavLink>
          <NavLink to="/knowledge">Knowledge Base</NavLink>
        </nav>
        <button className="link" onClick={logout}>Log out</button>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

function Protected({ children }) {
  return getToken() ? <Layout>{children}</Layout> : <Navigate to="/login" replace />;
}

export default function App() {
  const page = (el) => <Protected>{el}</Protected>;
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={page(<Dashboard />)} />
      <Route path="/students" element={page(<Students />)} />
      <Route path="/students/:id" element={page(<StudentDetail />)} />
      <Route path="/campaigns" element={page(<Campaigns />)} />
      <Route path="/campaigns/:id" element={page(<CampaignDetail />)} />
      <Route path="/calls" element={page(<Calls />)} />
      <Route path="/calls/:id" element={page(<CallDetail />)} />
      <Route path="/rules" element={page(<Rules />)} />
      <Route path="/knowledge" element={page(<Knowledge />)} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
