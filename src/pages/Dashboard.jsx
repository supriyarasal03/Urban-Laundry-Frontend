import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3, ClipboardList, Clock, IndianRupee, LayoutDashboard, LogOut, Menu, Plus,
  Shirt, Sparkles, Trash2, TrendingDown, Truck, User, X,
} from "lucide-react";
import { endSession, getName } from "../auth.js";
import useSessionKeepAlive from "../useSessionKeepAlive.js";
import "./Dashboard.css";

const MENU = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/dashboard/services", label: "Services", icon: Sparkles },
  { to: "/dashboard/items", label: "Items", icon: Shirt },
  { to: "/dashboard/prices", label: "Prices", icon: IndianRupee },
  { to: "/dashboard/new-order", label: "New Order", icon: Plus },

  { to: "/dashboard/orders", label: "Orders", icon: ClipboardList },
  { to: "/dashboard/dry-clean", label: "Dry Clean", icon: Truck },
  { to: "/dashboard/delayed-orders", label: "Delayed Orders", icon: Clock },
  { to: "/dashboard/deleted-orders", label: "Deleted Orders", icon: Trash2 },
  { to: "/dashboard/loss", label: "Loss", icon: TrendingDown },
  { to: "/dashboard/reports", label: "Reports", icon: BarChart3 },
  { to: "/dashboard/profile", label: "Profile", icon: User },
];

// Bottom tab bar on phones: the most used pages, New Order in the middle
const TABS = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/dashboard/orders", label: "Orders", icon: ClipboardList },
  { to: "/dashboard/new-order", label: "New", icon: Plus, main: true },
  { to: "/dashboard/items", label: "Items", icon: Shirt },
  { to: "/dashboard/prices", label: "Prices", icon: IndianRupee },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  // The name is kept in state so the Profile page can update it without a reload
  const [name, setName] = useState(getName());

  // Renews the login while the user works, logs out after 15 minutes of inactivity
  useSessionKeepAlive();

  const logout = () => {
    endSession();
    navigate("/", { replace: true });
  };

  const firstName = name.trim().split(" ")[0] || "there";
  const initial = name.trim().charAt(0).toUpperCase() || "A";
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long",
  });

  return (
    <div className="dash-layout">
      {open && <div className="dash-backdrop" onClick={() => setOpen(false)} />}

      <aside className={`dash-sidebar ${open ? "open" : ""}`}>
        <div className="dash-brand">
          <span className="dash-logo dash-logo-img"><img src="/images/urban-logo.jpeg" alt="Urban Laundry" /></span>
          <div>
            <strong>Urban Laundry</strong>
            <small>Admin panel</small>
          </div>
        </div>

        <nav>
          <p className="dash-menu-label">Menu</p>
          <ul className="dash-menu">
            {MENU.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) => (isActive ? "active" : "")}
                  onClick={() => setOpen(false)}
                >
                  <Icon size={19} /> <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="dash-side-user">
          <span className="dash-avatar">{initial}</span>
          <div>
            <strong>{name}</strong>
            <small>Signed in</small>
          </div>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <button
            className="dash-burger"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div className="dash-mobile-brand">
            <span className="dash-logo dash-logo-img"><img src="/images/urban-logo.jpeg" alt="Urban Laundry" /></span>
            Urban Laundry
          </div>

          <div className="dash-greet">
            <small>{today}</small>
            <strong>Welcome back, {firstName}</strong>
          </div>

          <Link
            to="/dashboard/profile"
            className="dash-user"
            title="My profile"
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <span className="dash-avatar">{initial}</span>
            <span className="dash-user-name">{name}</span>
          </Link>

          <button className="btn btn-primary dash-logout" onClick={logout} aria-label="Logout">
            <LogOut size={16} /> <span>Logout</span>
          </button>
        </header>

        <main className="dash-content">
          <Outlet context={{ setName }} />
        </main>
      </div>

      <nav className="dash-tabs" aria-label="Quick navigation">
        {TABS.map(({ to, label, icon: Icon, end, main }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `dash-tab ${main ? "main" : ""} ${isActive ? "active" : ""}`}
          >
            <span className="dash-tab-icon"><Icon size={main ? 24 : 21} /></span>
            <span className="dash-tab-label">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}