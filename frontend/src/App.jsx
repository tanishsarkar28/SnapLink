import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import Home from './components/Home';
import Dashboard from './components/Dashboard';
import UrlAnalytics from './components/UrlAnalytics';

function Navbar() {
  return (
    <nav className="navbar">
      <NavLink to="/" className="navbar-brand">
        <div className="logo-icon">🔗</div>
        SnapLink
      </NavLink>
      <div className="navbar-nav">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        >
          Shorten
        </NavLink>
        <NavLink
          to="/dashboard"
          className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        >
          Dashboard
        </NavLink>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <>
      {/* Decorative background orbs */}
      <div className="orbs">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
      </div>

      <div style={{ position: 'relative', zIndex: 1 }}>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/analytics/:shortCode" element={<UrlAnalytics />} />
        </Routes>
      </div>
    </>
  );
}
