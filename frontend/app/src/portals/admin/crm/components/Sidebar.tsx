import React from "react";
import { NavLink as RouterLink } from "react-router-dom";

/* ---------- Types ---------- */
export interface NavItem {
  label: string;
  icon: React.ReactNode;
  badge?: number;
  to?: string;
}

/* ---------- Icon helper ---------- */
/** Icon drawn from an SVG file but coloured by the surrounding text colour (currentColor). */
const navIcon = (src: string, size = 16): React.ReactNode => (
  <span
    className="sm-icon"
    aria-hidden="true"
    style={{
      width: size,
      height: size,
      WebkitMaskImage: `url(${src})`,
      maskImage: `url(${src})`,
    }}
  />
);

/* ---------- Data ---------- */
export const mainNav: NavItem[] = [
  { label: "Overview", icon: navIcon("/images/overview.svg"), to: "/admin" },
  { label: "Projects", icon: navIcon("/images/projects.svg"), to: "/admin/projects" },
  { label: "Workers", icon: navIcon("/images/workers.svg", 20), to: "/admin/workers" },
  { label: "Accommodation", icon: navIcon("/images/accommodation_menu.svg"), to: "/admin/accommodation" },
  { label: "Tasks & Announcements", icon: navIcon("/images/task.svg"), to: "/admin/tasks" },
  { label: "Documents & Alerts", icon: navIcon("/images/documents_alerts.svg"), to: "/admin/documents", badge: 13 },
  { label: "Contacts", icon: navIcon("/images/contacts.svg"), to: "/admin/contacts" },
];

export const secondaryNav: NavItem[] = [
  { label: "Sales", icon: navIcon("/images/sales.svg", 20), to: "/admin/sales" },
  { label: "Settings", icon: navIcon("/images/settings.svg", 20), to: "/admin/settings" },
];

/* ---------- Components ---------- */
const SideLink: React.FC<{ item: NavItem }> = ({ item }) => {
  const inner = (
    <>
      {item.icon}
      <span className="sm-nav-label">{item.label}</span>
      {item.badge !== undefined && <span className="sm-badge">{item.badge}</span>}
    </>
  );
  return item.to ? (
    <RouterLink
      to={item.to}
      end={item.to === "/admin"}
      className={({ isActive }) => `sm-nav-item${isActive ? " is-active" : ""}`}
    >
      {inner}
    </RouterLink>
  ) : (
    <a href="#" className="sm-nav-item">{inner}</a>
  );
};

export default function Sidebar(): React.JSX.Element {
  return (
    <aside className="sm-sidebar">
      <style>{css}</style>

      <div className="sm-logo">
        <img src="/staffmate-logo.png" alt="Staffmate - Your Workforce" className="sm-logo-img" />
      </div>

      <nav className="sm-nav">
        {mainNav.map((n) => (
          <SideLink key={n.label} item={n} />
        ))}
        <hr className="sm-divider" />
        {secondaryNav.map((n) => (
          <SideLink key={n.label} item={n} />
        ))}
      </nav>

      <div className="sm-user">
        <div className="sm-avatar sm-avatar-lg">MM</div>
        <div>
          <div className="sm-user-name">Marek Máhr</div>
          <div className="sm-user-role">Managing Director</div>
        </div>
      </div>
    </aside>
  );
}

/* ---------- Styles (sidebar only) ---------- */
const css = `
.sm-sidebar{width:var(--sb-w);flex:none;background:#fff;border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
.sm-logo{padding:21px 19px 16px}
.sm-logo-img{display:block;height:30px;width:auto;max-width:100%;object-fit:contain}
.sm-nav{padding:11px 12px;flex:1;min-height:0;overflow-y:auto}
.sm-nav-item{display:flex;align-items:center;gap:12px;padding:0 14px;height:clamp(38px,3.6vh + 14px,43px);border-radius:8px;font-size:var(--fs-base);margin-bottom:2px}
.sm-nav-item svg{flex:none}
.sm-nav-label{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sm-nav-item.is-active{background:var(--green-soft);color: #146c2e;font-weight:600}

/* nav icons follow the label colour (masked SVG, painted with currentColor) */
.sm-icon{
  display:inline-block;flex:none;
  background-color:currentColor;
  -webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  -webkit-mask-position:center;mask-position:center;
  -webkit-mask-size:contain;mask-size:contain;
}

/* Dark mode: active sidebar navigation item */
html[data-theme="dark"] .sm-nav-item.is-active {
  background: var(--green-soft) !important;
  color: #9dd5a0 !important;
  font-weight: 600;
}

.sm-badge{margin-left:auto;flex:none;background:var(--danger-bg);color:var(--danger);font-weight:700;font-size:13px;padding:2px 9px;border-radius:999px}
.sm-app .sm-divider{border:0;border-top:1px solid var(--line);margin:14px 5px 12px}
.sm-user{display:flex;align-items:center;gap:11px;padding:13px 14px;border-top:1px solid var(--line)}
.sm-user-name{font-weight:600;font-size:var(--fs-sm)}
.sm-user-role{color:var(--muted);font-size:var(--fs-sm)}
.sm-avatar-lg{width:38px;height:38px}
/* dark theme: icon colours */
html[data-theme="dark"] .sm-nav-item .sm-icon{background-color:var(--text,#e6ebe7)!important}
html[data-theme="dark"] .sm-nav-item.is-active .sm-icon{background-color:#9dd5a0!important}
`;