import React, { useEffect, useState } from "react";
import {
  Factory, Building2, CircleCheck, CalendarDays, UserPlus, Inbox, ChevronRight,
  Clock, ClipboardCheck, TriangleAlert, Megaphone,
  CalendarClock, BookOpen,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AddWorkerPage from "../../../../features/workers/pages/AddWorkerPage";
import AsOfDateDialog from "../../../../pages/AsOfDateDialog";

/* ---------- Types ---------- */
type Tone = "default" | "danger";

interface Stat {
  title: string;
  value: number;
  caption: string;
  tone?: Tone;
  to?: string;
}

interface QueueItem {
  count: number;
  title: string;
  subtitle: string;
  warn?: boolean;
  to?: string;
}

interface AlertItem {
  icon: React.ReactNode;
  who: string;
  text: string;
  warn: boolean;
  to: string; // where the Review button goes
}

interface Announcement {
  id: number;
  title: string;
  author: string;
  published: string;
  validUntil: string;
  audience: string;
  pinned: boolean;
  body: string;
}

/* ---------- Helpers ---------- */
/** "2026-09-09" -> "09 Sep 2026" */
const formatAsOf = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const scrollToTop = () => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
  document.querySelectorAll<HTMLElement>("*").forEach((node) => {
    if (node.scrollTop > 0) node.scrollTo({ top: 0, behavior });
  });
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior });
};

const useGo = () => {
  const navigate = useNavigate();
  return (to: string, _el?: HTMLElement | null) => {
    scrollToTop();
    navigate(to);
    [0, 50, 150, 300, 600].forEach((ms) => setTimeout(scrollToTop, ms));
  };
};

/**
 * Link for the "Daily work status" Open button.
 * Opens the Projects page on the Daily work status tab with the
 * project and date pre-selected (as in the screenshot).
 * Change DAILY_PROJECT / DAILY_DATE to whatever you want it to open with.
 */
const DAILY_PROJECT = "Warehouse Ops";
const DAILY_DATE = "2026-08-20"; // yyyy-mm-dd
const DAILY_STATUS_LINK =
  `/admin/projects?tab=daily&project=${encodeURIComponent(DAILY_PROJECT)}&date=${DAILY_DATE}`;

/** Opens the Projects page directly on one project's detail page (General tab). */
const projectDetailLink = (name: string) => `/admin/projects?detail=${encodeURIComponent(name)}`;

/**
 * Opens the Workers page directly on one worker's profile.
 * WorkersPage reads ?worker=<id or name> from the URL.
 */
const workerLink = (id: string) => `/admin/workers?worker=${encodeURIComponent(id)}`;

/**
 * Opens the Accommodation page directly on one facility's detail page.
 * AccommodationPage reads ?facility=<facility name> from the URL.
 */
const facilityLink = (name: string) => `/admin/accommodation?facility=${encodeURIComponent(name)}`;

/**
 * Opens Tasks & Announcements on the Company Announcements tab with one announcement's details open.
 * TasksPage reads ?tab=announcements&announcement=<id> from the URL.
 */
const announcementLink = (id: number) => `/admin/tasks?tab=announcements&announcement=${id}`;

/* ---------- Data ---------- */
const topStats: Stat[] = [
  { title: "Assigned to a project", value: 41, caption: "Active assignments today", to: "/admin/workers?tab=assigned" },
  { title: "Available", value: 9, caption: "Ready for a project", to: "/admin/workers?tab=avail" },
  { title: "In preparation", value: 3, caption: "Awaiting arrival / docs", to: "/admin/workers?tab=prep" },
  { title: "Accommodated", value: 4, caption: "Active stay today", to: "/admin/workers?tab=accom" },
  { title: "Documents needing action", value: 13, caption: "Items, not people", tone: "danger", to: "/admin/documents" },
];

const bottomStats: Stat[] = [
  { title: "Active Projects", value: 4, caption: "of 6 total engagements", to: "/admin/projects" },
  { title: "Pending action", value: 12, caption: "Calculated from dated records", tone: "danger", to: "/admin/workers?tab=pending" },
  { title: "Available Beds", value: 218, caption: "Across 5 contracted facilities", to: "/admin/accommodation" },
];

const queue: QueueItem[] = [
  { count: 2, title: "Daily records overdue", subtitle: "Line 3 Assembly, CNC Machining Hall", to: "/admin/projects?tab=daily" },
  { count: 1, title: "Deregistration documents to verify", subtitle: "Andriy Ionescu", warn: true, to: "/admin/workers?tab=pending" },
  { count: 2, title: "Social Insurance evidence to verify", subtitle: "Dmytro Kovalenko, Nikola Ionescu", warn: true, to: "/admin/workers?tab=pending" },
  { count: 1, title: "Terminations missing documentation", subtitle: "Viorel Koval", to: "/admin/workers?tab=pending" },
  { count: 1, title: "Expected departures reported by coordinators", subtitle: "Taras Georgiev", warn: true, to: "/admin/workers?tab=coordinator" },
  { count: 1, title: "Daily records to review after late verification", subtitle: "Petar Marković", warn: true, to: "/admin/projects?tab=daily" },
];

const dailyStatus = [
  { project: "AutoParts Slovakia", state: "Confirmed", ok: true },
  { project: "Line 3 Assembly", state: "Not started · overdue", ok: false },
  { project: "Warehouse Ops", state: "Confirmed", ok: true },
  { project: "CNC Machining Hall", state: "Draft · overdue", ok: false },
];

const projects = [
  { name: "AutoParts Slovakia", client: "Bosch Automotive s.r.o.", location: "Trnava", coordinator: "Jana Kollárová", assigned: 11, additional: 7 },
  { name: "Line 3 Assembly", client: "Kia Motors Slovakia", location: "Žilina", coordinator: "Peter Vrábel", assigned: 11, additional: 0 },
  { name: "Warehouse Ops", client: "DHL Logistics SK", location: "Bratislava", coordinator: "Jana Kollárová", assigned: 11, additional: 2 },
];

/**
 * Review links open the worker's profile on the Workers page (?worker=<id>).
 * IDs match the data in WorkersPage: Ivan Petrenko SM-1042, Marko Jovanović SM-0922, Anh Popa SM-1149.
 *
 * The alert icons are CSS-mask <span>s (not <img>) so their colour can be set exactly in dark theme:
 * red rows -> #ffdad6, amber row -> #ffc46b (see the .sm-alert-icon rules in the <style> below).
 */
const alerts: AlertItem[] = [
  {
    icon: <span className="sm-alert-icon sm-icon-blocked" aria-hidden="true" />,
    who: "Ivan Petrenko",
    text: "— Blocked: SP not verified for 03 Feb 2025 start (AutoParts Slovakia)",
    warn: false,
    to: workerLink("SM-1042"),
  },
  {
    icon: <span className="sm-alert-icon sm-icon-trc" aria-hidden="true" />,
    who: "Marko Jovanović",
    text: "— TRC / Residence Card expired 3 days ago",
    warn: false,
    to: workerLink("SM-0922"),
  },
  {
    icon: <span className="sm-alert-icon sm-icon-blocked" aria-hidden="true" />,
    who: "Anh Popa",
    text: "— Blocked: SP not verified for 07 Sep 2026 start (Line 3 Assembly)",
    warn: false,
    to: workerLink("SM-1149"),
  },
  {
    icon: <span className="sm-alert-icon sm-icon-records" aria-hidden="true" />,
    who: "1",
    text: "worker(s) have daily records to review after later Social Insurance verification",
    warn: true,
    to: DAILY_STATUS_LINK,
  },
];

const beds = [
  { name: "Villa Rezidencia Trnava", detail: "40 contracted · 38 available", pct: "5%" },
  { name: "Hostel Nitra Central", detail: "28 contracted · 26 available", pct: "7%" },
];

const tasks = [
  { title: "Verify SP registration — Ivan Petrenko", meta: "Due 09 Sep 2026 · High priority" },
  { title: "Confirm TRC renewal — Marko Jovanović", meta: "Due 10 Sep 2026 · Medium priority" },
];

/** Company announcements. Clicking one opens it on the Tasks & Announcements page. */
const announcements: Announcement[] = [
  {
    id: 1,
    title: "September salary payment date: 27 Sep",
    author: "Marek Máhr",
    published: "01 Sep 2026",
    validUntil: "27 Sep 2026",
    audience: "All users",
    pinned: true,
    body: "Salaries for September will be paid on 27 September as usual. Please direct any payroll queries to your coordinator.",
  },
];

const events = [
  { title: "Arrival: Nguyen Van An", meta: "Planned 11 Sep 2026" },
  { title: "Arrival: Minh Koval", meta: "Planned 20 Sep 2026" },
  { title: "Arrival: Dragan Savchenko", meta: "Planned 30 Aug 2026" },
  { title: "Project start: Packaging Line B", meta: "15 Sep 2026" },
];

const contacts = [
  { name: "Jana Kollárová", detail: "Coordinator · Staffmate · +421 900 111 222" },
  { name: "Tomáš Beňo", detail: "Site Manager · Bosch Automotive s.r.o. · +421 900 333 444" },
  { name: "Silvia Hraško", detail: "Property Manager · Rezidencia Partner s.r.o. · +421 900 555 666" },
];

/* ---------- Components ---------- */
const StatCell: React.FC<{ stat: Stat; onClick?: (el: HTMLElement) => void }> = ({ stat, onClick }) => (
  <div
    className={`sm-stat${onClick ? " is-clickable" : ""}`}
    role={onClick ? "button" : undefined}
    tabIndex={onClick ? 0 : undefined}
    style={onClick ? { cursor: "pointer" } : undefined}
    onClick={onClick ? (e) => onClick(e.currentTarget) : undefined}
    onKeyDown={(e: React.KeyboardEvent) => {
      if (onClick && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        onClick(e.currentTarget as HTMLElement);
      }
    }}
  >
    <div className="sm-stat-title">{stat.title}</div>
    <div className={`sm-stat-value${stat.tone === "danger" ? " is-danger" : ""}`}>
      {stat.value}
    </div>
    <div className="sm-stat-caption">{stat.caption}</div>
  </div>
);

const StatGroup: React.FC<{ stats: Stat[]; cols: number }> = ({ stats, cols }) => {
  const go = useGo();
  return (
    <section
      className="sm-card sm-stat-group"
      style={{ "--cols": cols } as React.CSSProperties}
    >
      {stats.map((s) => (
        <StatCell key={s.title} stat={s} onClick={s.to ? (el) => go(s.to!, el) : undefined} />
      ))}
    </section>
  );
};

const WorkQueue: React.FC = () => {
  const go = useGo();
  return (
    <section className="sm-card sm-queue">
      <div className="sm-queue-head">
        <h3><Inbox size={16} strokeWidth={1.6} /> My work queue</h3>
        <span>8 items in 6 groups</span>
      </div>
      {queue.map((q) => (
        <button
          key={q.title}
          type="button"
          className="sm-queue-row"
          onClick={(e) => q.to && go(q.to, e.currentTarget)}
        >
          <span className={`sm-count${q.warn ? " is-warn" : ""}`}>{q.count}</span>
          <span className="sm-queue-text">
            <strong>{q.title}</strong>
            <small>{q.subtitle}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
    </section>
  );
};

const CardHead: React.FC<{ icon: React.ReactNode; title: string; link?: string; to?: string }> = ({ icon, title, link, to }) => {
  const go = useGo();
  return (
    <div className="sm-ch">
      <h3>{icon} {title}</h3>
      {link && (
        <a
          href={to ?? "#"}
          className="sm-link"
          onClick={(e) => {
            e.preventDefault();
            if (to) go(to, e.currentTarget);
          }}
        >
          {link}
        </a>
      )}
    </div>
  );
};

const DailyStatus: React.FC = () => {
  const go = useGo();
  return (
    <section className="sm-card sm-pad">
      <CardHead
        icon={<ClipboardCheck size={16} strokeWidth={1.6} />}
        title="Daily work status — 08 Sep 2026"
        link="Open"
        to={DAILY_STATUS_LINK}
      />
      <div className="sm-banner"><Clock size={16} /> 2 record(s) were due by 9:30 today (Slovak time) and are not confirmed.</div>
      {dailyStatus.map((d) => (
        <div key={d.project} className="sm-row">
          <div>
            <strong>{d.project}</strong>
            <small>11 workers on the list for 08 Sep 2026</small>
          </div>
          <div className="sm-row-right">
            <span className={`sm-pill sm-daily-status ${d.ok ? "ok" : "bad"}`}>
              {d.state}
            </span>
            {!d.ok && (
              <button
                type="button"
                className="sm-btn sm-btn-primary sm-btn-sm"
                onClick={(e) =>
                  go(
                    `/admin/projects?tab=daily&project=${encodeURIComponent(d.project)}&date=2026-09-08`,
                    e.currentTarget
                  )
                }
              >
                Record
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
};

const ProjectsTable: React.FC = () => {
  const go = useGo();
  return (
    <section className="sm-card sm-pad">
      <CardHead
        icon={<span className="sm-ch-icon sm-chi-projects" aria-hidden="true" />}
        title="Projects & Assignments"
        link="View all"
        to="/admin/projects"
      />
      <div className="sm-table-wrap">
        <table className="sm-table">
          <thead>
            <tr><th>Project / Factory</th><th>Location</th><th>Coordinator</th><th>Assigned</th><th>Additional</th></tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.name}>
                <td>
                  <button
                    type="button"
                    className="sm-proj-link"
                    onClick={(e) => go(projectDetailLink(p.name), e.currentTarget)}
                  >
                    <strong>{p.name}</strong>
                  </button>
                  <small>{p.client}</small>
                </td>
                <td>{p.location}</td>
                <td>{p.coordinator}</td>
                <td>{p.assigned}</td>
                <td>{p.additional}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const CriticalAlerts: React.FC = () => {
  const go = useGo();
  return (
    <section className="sm-card sm-pad">
      <CardHead icon={<img src="/images/critical_alerts.svg" />} title="Critical Alerts" link="View all" to="/admin/documents" />
      {alerts.map((a) => (
        <div key={a.who + a.text} className={`sm-alert${a.warn ? " is-warn" : ""}`}>
          {a.icon}
          <span className="sm-alert-text"><b>{a.who}</b> {a.text}</span>
          <a
            href={a.to}
            className="sm-link"
            onClick={(e) => {
              e.preventDefault();
              go(a.to, e.currentTarget);
            }}
          >
            Review
          </a>
        </div>
      ))}
    </section>
  );
};

const AccommodationCard: React.FC = () => {
  const go = useGo();
  return (
    <section className="sm-card sm-pad">
      <CardHead
        icon={<span className="sm-ch-icon sm-chi-accommodation" aria-hidden="true" />}
        title="Accommodation"
        link="View all"
        to="/admin/accommodation"
      />
      <dl className="sm-kv">
        <dt>Contracted</dt><dd>222 beds</dd>
        <dt>Occupied</dt><dd>4 beds</dd>
        <dt>Available</dt><dd className="good">218 beds</dd>
      </dl>
      {beds.map((b) => (
        <button
          key={b.name}
          type="button"
          className="sm-row sm-row-btn"
          onClick={(e) => go(facilityLink(b.name), e.currentTarget)}
        >
          <div><strong>{b.name}</strong><small>{b.detail}</small></div>
          <span className="sm-pill ok sm-bed-pill">{b.pct}</span>
        </button>
      ))}
    </section>
  );
};

const TasksCard: React.FC = () => (
  <section className="sm-card sm-pad">
    <CardHead
      icon={<span className="sm-ch-icon sm-chi-tasks" aria-hidden="true" />}
      title="My Tasks"
      link="View all"
      to="/admin/tasks"
    />
    {tasks.map((t) => (
      <div key={t.title} className="sm-row">
        <div><strong>{t.title}</strong><small>{t.meta}</small></div>
        <span className="sm-pill warn sm-task-due-pill">Due soon</span>
      </div>
    ))}
  </section>
);

const AnnouncementsCard: React.FC = () => {
  const go = useGo();
  return (
    <section className="sm-card sm-pad">
      <CardHead
        icon={<span className="sm-ch-icon sm-chi-announcement" aria-hidden="true" />}
        title="Company Announcements"
      />
      {announcements.map((a) => (
        <button
          key={a.id}
          type="button"
          className="sm-row sm-row-btn"
          onClick={(e) => go(announcementLink(a.id), e.currentTarget)}
        >
          <div>
            <strong>{a.pinned ? "📌 " : ""}{a.title}</strong>
            <small>{a.audience}{a.pinned ? " · Pinned" : ""}</small>
          </div>
        </button>
      ))}
    </section>
  );
};

const EventsCard: React.FC = () => (
  <section className="sm-card sm-pad">
    <CardHead icon={<CalendarClock size={16} strokeWidth={1.6} />} title="Upcoming Events" />
    {events.map((e) => (
      <div key={e.title} className="sm-row">
        <div><strong>{e.title}</strong><small>{e.meta}</small></div>
      </div>
    ))}
  </section>
);

const ContactsCard: React.FC = () => (
  <section className="sm-card sm-pad">
    <CardHead icon={<BookOpen size={16} strokeWidth={1.6} />} title="Important Contacts" link="View all" to="/admin/contacts" />
    <div className="sm-contacts">
      {contacts.map((c) => (
        <div key={c.name}><strong>{c.name}</strong><small>{c.detail}</small></div>
      ))}
    </div>
  </section>
);

/* ---------- Hook for the Projects page (Daily work status tab) ---------- */
/**
 * Import in the Projects page:
 *   import { useDailyStatusParams } from "<path>/OverviewContent";
 *   const { project, setProject, date, setDate } = useDailyStatusParams(projectNames[0]);
 * Reads ?project=...&date=yyyy-mm-dd from the URL (set by the Overview "Open" button).
 */
const previousDay = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};

export function useDailyStatusParams(defaultProject: string) {
  const [params] = useSearchParams();
  const [project, setProject] = useState(params.get("project") ?? defaultProject);
  const [date, setDate] = useState(params.get("date") ?? previousDay());

  // Re-sync when the URL changes (e.g. clicking Open while already on that page)
  useEffect(() => {
    const p = params.get("project");
    const d = params.get("date");
    if (p) setProject(p);
    if (d) setDate(d);
  }, [params]);

  return { project, setProject, date, setDate };
}

/* ---------- Styles ----------
 * Everything the Overview page needs on top of the shared styles in
 * AdminWorkspace.tsx (theme tokens, .sm-card, .sm-stat-group, .sm-table,
 * .sm-pill, .sm-btn ...). All colours come from the theme variables, so this
 * page follows the light / dark theme automatically.
 */
const overviewCss = `
/* ---- work queue ---- */
.sm-queue{padding:0 22px;margin-bottom:19px}
.sm-queue-head{display:flex;justify-content:space-between;align-items:center;height:67px;color:var(--muted);gap:12px}
.sm-queue-head h3{display:flex;align-items:center;gap:11px;font-size:clamp(16px,.9vw + .3rem,18px);font-weight:600;color:var(--text)}
.sm-queue-head span{font-size:var(--fs-base)}
.sm-queue-row{display:flex;align-items:center;gap:18px;width:100%;text-align:left;padding:11px 0 16px;border-bottom:1px solid var(--line)}
.sm-queue-row:last-child{border-bottom:0}
.sm-queue-row svg{flex:none;color:var(--muted)}
.sm-count{flex:none;width:42px;height:42px;border-radius:8px;background:var(--danger-bg);color:var(--danger);font-weight:700;font-size:19px;display:grid;place-items:center}
.sm-count.is-warn{background:var(--warn-bg);color:var(--warn-text)}
.sm-queue-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.sm-queue-text strong{font-size:14px;font-weight:600;color:var(--text)}
.sm-queue-text small{font-size:13px;color:var(--muted)}

/* ---- overview sections ---- */
.sm-pad{padding:0 22px 14px;margin-bottom:19px}
.sm-grid2{display:grid;grid-template-columns:1.3fr 1fr;gap:19px;align-items:stretch;margin-bottom:19px}
.sm-grid2 > .sm-card{margin-bottom:0;min-width:0}
.sm-ch{display:flex;justify-content:space-between;align-items:center;height:62px;gap:12px}
.sm-ch h3{display:flex;align-items:center;gap:11px;font-size:clamp(16px,.9vw + .3rem,18px);font-weight:600;color:var(--text)}
.sm-link{color:var(--green);font-weight:600;font-size:var(--fs-sm);white-space:nowrap}
.sm-banner{display:flex;align-items:center;gap:11px;background:var(--danger-bg);color:var(--danger);border-radius:8px;padding:12px 16px;font-size:var(--fs-base);margin-bottom:8px}
.sm-banner svg{flex:none}
.sm-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 8px}
.sm-row > div:first-child{min-width:0}
.sm-row strong,.sm-contacts strong{display:block;font-size:var(--fs-base);font-weight:600;color:var(--text)}
.sm-row small,.sm-contacts small{display:block;font-size:var(--fs-sm);color:var(--muted)}
.sm-row-right{display:flex;align-items:center;gap:10px;flex:none}
.sm-alert{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:10px;background:var(--danger-bg);color:var(--text);margin-bottom:10px}
.sm-alert svg{flex:none;color:var(--danger)}
.sm-alert.is-warn{background:var(--warn-bg)}
.sm-alert.is-warn svg{color:var(--warn-text)}
.sm-alert-text{flex:1;min-width:0;font-size:var(--fs-sm);line-height:1.45}
.sm-kv{display:grid;grid-template-columns:minmax(120px,280px) 1fr;row-gap:10px;margin:0 0 12px 8px;font-size:var(--fs-base)}
.sm-kv dt{color:var(--muted)} .sm-kv dd{margin:0;color:var(--text)}
.sm-kv dd.good{color:var(--green);font-weight:700}
.sm-contacts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;padding:8px 8px 10px}

@media (max-width:1100px){
  .sm-grid2,.sm-contacts{grid-template-columns:1fr}
}

/* ---- Overview-specific tweaks ---- */

/* Smaller percentage badges in Accommodation */
.sm-bed-pill {
  padding: 2px 8px !important;
  font-size: 12px !important;
  line-height: 1.2 !important;
  min-height: 26px;
  border-radius: 20px;
  gap: 6px;
}

.sm-bed-pill::before {
  width: 7px;
  height: 7px;
}
.sm-stat.is-clickable { transition: background-color 0.15s ease; }
.sm-stat.is-clickable:hover { background-color: var(--hover-soft); }
.sm-stat.is-clickable:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
.sm-ch .sm-link { color: #edf2ee; font-weight: 500; text-decoration: none; }
.sm-ch .sm-link:hover { text-decoration: none; }
.sm-alert .sm-link { color: var(--green); font-weight: 500; text-decoration: none; cursor: pointer; }
.sm-alert .sm-link:hover { text-decoration: none; }

/* Clickable project name in "Projects & Assignments" */
.sm-proj-link {
  display: block; padding: 0; border: 0; background: none;
  font: inherit; color: inherit; text-align: left; cursor: pointer;
}
.sm-proj-link:hover strong { color: var(--green); text-decoration: none; }
.sm-proj-link:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 4px; }

.sm-queue .sm-queue-row {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 14px 0;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.sm-queue .sm-queue-row:last-child { border-bottom: 0; }
.sm-queue .sm-queue-row:hover { background-color: var(--hover-soft); }

/* Clickable rows (announcements, facilities) */
.sm-row-btn {
  width: 100%;
  background: transparent;
  border: 0;
  text-align: left;
  font: inherit;
  color: inherit;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.sm-row-btn:hover { background-color: var(--hover-soft); }
.sm-row-btn:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
/* Smaller Due soon badge in My Tasks */
.sm-task-due-pill {
  padding: 4px 9px !important;
  font-size: 12px !important;
  line-height: 1.2;
  min-height: 24px;
  border-radius: 20px;
  gap: 5px;
}

.sm-task-due-pill::before {
  width: 7px;
  height: 7px;
}
/* Smaller daily status badges */
.sm-daily-status {
  padding: 4px 10px !important;
  font-size: 12px !important;
  line-height: 1.2 !important;
  min-height: 26px;
  border-radius: 20px;
  gap: 6px;
}

/* Smaller status dots */
.sm-daily-status::before {
  width: 7px;
  height: 7px;
}

/* Smaller Record button */
.sm-daily-record {
  padding: 6px 12px !important;
  font-size: 12px !important;
  min-height: 32px;
  border-radius: 8px;
}
/* Add Worker icon: #08390f in dark theme only */
html[data-theme="dark"] .sm-btn-primary img[src$="worker_add.svg"] {
  filter: brightness(0) saturate(100%) invert(17%) sepia(65%) saturate(6327%)
          hue-rotate(141deg) brightness(38%) contrast(94%);
}
/* Critical Alerts icon: #edf2ee in dark theme only */
html[data-theme="dark"] img[src$="critical_alerts.svg"] {
  filter: brightness(0) saturate(100%) invert(52%) sepia(0%) saturate(2047%)
          hue-rotate(84deg) brightness(146%) contrast(172%);
}

/* ---- Critical Alerts row icons (CSS masks, so the colour is exact) ----
   light theme: the original SVG files
   dark theme : red rows -> #ffdad6, amber row -> #ffc46b */
.sm-alert .sm-alert-icon {
  display: block;
  flex: none;
  width: 18px;
  height: 18px;
  background: var(--icon) center / contain no-repeat;
}
.sm-alert .sm-icon-blocked { --icon: url(/images/blocked.svg); }
.sm-alert .sm-icon-trc { --icon: url(/images/trc.svg); }
.sm-alert .sm-icon-records { --icon: url(/images/records.svg); }

html[data-theme="dark"] .sm-alert:not(.is-warn) .sm-alert-icon {
  background: #ffdad6 !important;
  -webkit-mask: var(--icon) center / contain no-repeat !important;
  mask: var(--icon) center / contain no-repeat !important;
  filter: none !important;
}
html[data-theme="dark"] .sm-alert.is-warn .sm-alert-icon {
  background: #ffc46b !important;
  -webkit-mask: var(--icon) center / contain no-repeat !important;
  mask: var(--icon) center / contain no-repeat !important;
  filter: none !important;
}

/* ---- Card header icons: Projects & Assignments, Accommodation, My Tasks, Company Announcements ----
   light theme: the original SVG files
   dark theme : exactly #e2e3db */
.sm-ch .sm-ch-icon {
  display: block;
  flex: none;
  width: 16px;
  height: 16px;
  background: var(--icon) center / contain no-repeat;
}
.sm-ch .sm-chi-projects { --icon: url(/images/projects.svg); }
.sm-ch .sm-chi-accommodation { --icon: url(/images/accomodation.svg); }
.sm-ch .sm-chi-tasks { --icon: url(/images/my_task.svg); }
.sm-ch .sm-chi-announcement { --icon: url(/images/company_announcement.svg); }

html[data-theme="dark"] .sm-ch .sm-ch-icon {
  background: #e2e3db !important;
  -webkit-mask: var(--icon) center / contain no-repeat !important;
  mask: var(--icon) center / contain no-repeat !important;
  filter: none !important;
}

html[data-theme="dark"] .sm-title-row,
html[data-theme="dark"] .sm-title-row:hover,
html[data-theme="dark"] .sm-title-row:hover > *,
html[data-theme="dark"] .sm-title-text,
html[data-theme="dark"] .sm-title-text:hover,
html[data-theme="light"] .sm-title-row,
html[data-theme="light"] .sm-title-row:hover,
html[data-theme="light"] .sm-title-text,
html[data-theme="light"] .sm-title-text:hover {
  background: transparent !important;
  background-color: transparent !important;
  box-shadow: none !important;
}

/* Add Worker button background */
.sm-btn.sm-btn-primary.sm-add-worker-btn,
html[data-theme="dark"] .sm-btn.sm-btn-primary.sm-add-worker-btn,
html[data-theme="light"] .sm-btn.sm-btn-primary.sm-add-worker-btn {
  background: #9dd5a0 !important;
  background-color: #9dd5a0 !important;
}

/* Keep the same colour on hover (slightly darker) */
.sm-btn.sm-btn-primary.sm-add-worker-btn:hover,
html[data-theme="dark"] .sm-btn.sm-btn-primary.sm-add-worker-btn:hover,
html[data-theme="light"] .sm-btn.sm-btn-primary.sm-add-worker-btn:hover {
  background: #8cc890 !important;
  background-color: #8cc890 !important;
}
`;

/** The overview (home) page body. Render it as the index route of /admin. */
export function OverviewContent(): React.JSX.Element {
  const [asOf, setAsOf] = useState("2026-09-09");
  const [asOfOpen, setAsOfOpen] = useState(false);
  const [addWorkerOpen, setAddWorkerOpen] = useState(false);
  return (
    <>
      <style>{overviewCss}</style>

      <div className="sm-crumb">Home</div>
      <div className="sm-title-row">
        <div className="sm-title-text">
          <h1>Overview</h1>
          <p>
            A live picture of who is working, where, and what needs attention today — as of{" "}
            <b>{formatAsOf(asOf)}</b>.
          </p>
        </div>
        <div className="sm-title-actions">
          <button type="button" className="sm-btn sm-btn-outline" onClick={() => setAsOfOpen(true)}>
            <CalendarDays size={16} strokeWidth={1.6} /> As of date
          </button>
          <button type="button" className="sm-btn sm-btn-primary" onClick={() => setAddWorkerOpen(true)}>
            <img
              src="/images/worker_add.svg"
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              style={{ display: "block" }}
            />{" "}
            Add Worker
          </button>
        </div>
      </div>

      <StatGroup stats={topStats} cols={5} />
      <StatGroup stats={bottomStats} cols={3} />
      <WorkQueue />
      <DailyStatus />
      <div className="sm-grid2"><ProjectsTable /><CriticalAlerts /></div>
      <div className="sm-grid2"><AccommodationCard /><TasksCard /></div>
      <div className="sm-grid2"><AnnouncementsCard /><EventsCard /></div>
      <ContactsCard />

      <AddWorkerPage open={addWorkerOpen} onClose={() => setAddWorkerOpen(false)} />
      <AsOfDateDialog
        open={asOfOpen}
        onClose={() => setAsOfOpen(false)}
        value={asOf}
        onApply={setAsOf}
      />
    </>
  );
}

export default OverviewContent;
