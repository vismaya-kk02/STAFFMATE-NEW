import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ChevronRight, ChevronDown, Plus, X } from "lucide-react";

/* ---------- Shared types ---------- */
export type ProjectStatus = "Active" | "In preparation" | "Completed";

export interface Project {
  name: string;
  client: string;
  industry: string;
  location: string;
  coordinator: string;
  startDate: string;
  assigned: number;
  confirmed: number;
  potential: number | null;
  status: ProjectStatus;
  endDate?: string; // ISO yyyy-mm-dd, set through the Edit Project dialog
  pid?: string;     // stable project ID (kept when the project is renamed)
}

/** Identifies a worker when opening the worker profile page. */
export interface WorkerRef { name: string; code?: string; role?: string; project: string }

/* ---------- Shared helpers (also used by ProjectsPage) ---------- */
export const parseIso = (iso: string) => new Date(`${iso}T00:00:00`);
export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fmtDate = (iso: string) =>
  parseIso(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** Opens the Accommodation page directly on one facility's detail page (AccommodationPage reads ?facility=<name>). */
const facilityLink = (name: string) => `/admin/accommodation?facility=${encodeURIComponent(name)}`;

export const CONFIRMER = "Marek Máhr";
export const stamp = () => {
  const d = new Date();
  return `${toIso(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/* ---------- Shared modal styles (used by every modal in both pages) ---------- */
export const modalCss = `
.ap-backdrop{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:16px;background:rgba(30,32,30,.38);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);overflow-y:auto}
.ap-modal{width:100%;max-width:735px;background:#fff;border-radius:16px;padding:27px 28px 26px;box-shadow:0 20px 56px rgba(0,0,0,.22);animation:ap-in .16s ease-out}
@keyframes ap-in{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.ap-modal{animation:none}}
.ap-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:26px}
.ap-head h2{margin:0;font-size:19px;line-height:1.2;font-weight:600;color:var(--text,#1c1c1a)}
.ap-close{display:grid;place-items:center;width:34px;height:34px;margin-right:0;border-radius:8px;color:#6b6f73;background:transparent;border:0;cursor:pointer;transition:background .15s,color .15s}
.ap-close svg{width:20px;height:20px}
.ap-close:hover{background:rgba(0,0,0,.08);color:var(--text,#1c1c1a)}
.ap-close:focus-visible{outline:2px solid var(--green,#1a6b2f);outline-offset:2px}
html[data-theme="dark"] .ap-close{background:rgba(255,255,255,.08)!important;color:var(--text,#edf2ee)}
html[data-theme="dark"] .ap-close:hover{background:rgba(255,255,255,.18)!important;color:#fff}

.ap-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px 15px}
.ap-field{display:flex;flex-direction:column;gap:6px;min-width:0}
.ap-field label{font-size:13px;color:var(--text,#1c1c1a)}
.ap-field input,.ap-select select{width:100%;height:37px;padding:0 13px;border:1px solid var(--line,#dedcd5);border-radius:6px;background:#fff;font:inherit;font-size:13.5px;color:var(--text,#1c1c1a);outline:none;box-sizing:border-box}
.ap-field input::placeholder{color:#8a8a85}
.ap-field input:focus,.ap-select select:focus{border-color:var(--green,#1a6b2f);box-shadow:0 0 0 3px rgba(26,107,47,.12)}
.ap-field input.is-error{border-color:#b42318}
.ap-err{font-size:12px;color:#b42318}
.ap-select{position:relative}
.ap-select select{appearance:none;-webkit-appearance:none;padding-right:36px;cursor:pointer}
.ap-select svg{position:absolute;right:11px;top:50%;transform:translateY(-50%);width:15px;height:15px;pointer-events:none;color:var(--text,#1c1c1a)}
.ap-hint{margin:18px 0 14px;font-size:13px;color:var(--muted,#6b6b66)}
.ap-save{height:36px;padding:0 16px;border-radius:6px;background:var(--green,#1a6b2f);color:#fff;font-size:14px;font-weight:600;cursor:pointer;border:none}
.ap-save:hover{filter:brightness(1.08); }
html[data-theme="dark"] .ap-modal{border:1px solid #26342b}
html[data-theme="dark"] .ap-save{background: #79c995!important;color:#08390f!important}
html[data-theme="dark"] .ap-save:hover{background: #79c995!important }
@media (max-width:640px){
  .ap-modal{padding:22px 18px}
  .ap-grid{grid-template-columns:1fr}
}
  /* white icons on the project detail action buttons in dark mode */


  
`;

/* ---------- Edit Project modal ---------- */
export interface ProjectPatch {
  name: string;
  coordinator: string;
  status: ProjectStatus;
  endDate: string; // ISO yyyy-mm-dd, or "" when there is no end date
}

const STATUS_OPTIONS: ProjectStatus[] = ["Active", "In preparation", "Completed"];

function EditProjectModal({ project, coordinators, onClose, onSave }: {
  project: Project;
  coordinators: string[];
  onClose: () => void;
  onSave: (patch: ProjectPatch) => void;
}): React.JSX.Element {
  const [name, setName] = useState(project.name);
  const [coordinator, setCoordinator] = useState(project.coordinator);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [endDate, setEndDate] = useState(project.endDate ?? "");
  const [touched, setTouched] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setTimeout(() => nameRef.current?.focus(), 0); }, []);

  // Close on Escape + lock page scroll while open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const nameMissing = touched && !name.trim();
  const options = coordinators.includes(coordinator) ? coordinators : [coordinator, ...coordinators];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim()) return;
    onSave({ name: name.trim(), coordinator, status, endDate });
  };

  return createPortal(
    <>
      <style>{modalCss}{editCss}</style>
      <div className="ap-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <form className="ap-modal ep-modal" role="dialog" aria-modal="true" aria-labelledby="ep-title" onSubmit={submit} noValidate>
          <div className="ap-head">
            <h2 id="ep-title">Edit Project</h2>
            <button type="button" className="ap-close" aria-label="Close" onClick={onClose}>
              <X size={20} strokeWidth={1.5} />
            </button>
          </div>

          <div className="ap-grid">
            <div className="ap-field">
              <label htmlFor="ep-name">Factory / Project Name</label>
              <input
                id="ep-name"
                ref={nameRef}
                className={nameMissing ? "is-error" : ""}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={nameMissing}
              />
              {nameMissing && <span className="ap-err">Enter a project name.</span>}
            </div>

            <div className="ap-field">
              <label htmlFor="ep-coord">Coordinator</label>
              <div className="ap-select">
                <select id="ep-coord" value={coordinator} onChange={(e) => setCoordinator(e.target.value)}>
                  {options.map((c) => <option key={c}>{c}</option>)}
                </select>
                <ChevronDown size={18} />
              </div>
            </div>

            <div className="ap-field">
              <label htmlFor="ep-status">Status</label>
              <div className="ap-select">
                <select id="ep-status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
                  {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                </select>
                <ChevronDown size={18} />
              </div>
            </div>

            <div className="ap-field">
              <label htmlFor="ep-end">Engagement End</label>
              <input id="ep-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <button type="submit" className="ap-save">Save Changes</button>
        </form>
      </div>
    </>,
    document.body,
  );
}

const editCss = `
.ep-modal .ap-save{margin-top:18px}
`;

/* ---------- Add Requirement modal ---------- */
interface NewRequirementInput {
  role: string;
  requested: number;
  from: string; // ISO yyyy-mm-dd, or "" when not set
  responsible: string;
  notes: string;
}

function AddRequirementModal({ coordinators, defaultResponsible, onClose, onSave }: {
  coordinators: string[];
  defaultResponsible: string;
  onClose: () => void;
  onSave: (r: NewRequirementInput) => void;
}): React.JSX.Element {
  const [role, setRole] = useState("");
  const [requested, setRequested] = useState("1");
  const [from, setFrom] = useState("");
  const [responsible, setResponsible] = useState(defaultResponsible);
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState(false);
  const roleRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setTimeout(() => roleRef.current?.focus(), 0); }, []);

  // Close on Escape + lock page scroll while open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const count = parseInt(requested, 10);
  const roleMissing = touched && !role.trim();
  const countInvalid = touched && !(count >= 1);
  const options = coordinators.includes(responsible) ? coordinators : [responsible, ...coordinators];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!role.trim() || !(count >= 1)) return;
    onSave({ role: role.trim(), requested: count, from, responsible, notes: notes.trim() });
  };

  return createPortal(
    <>
      <style>{modalCss}{requirementCss}</style>
      <div className="ap-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <form className="ap-modal ar-modal" role="dialog" aria-modal="true" aria-labelledby="ar-title" onSubmit={submit} noValidate>
          <div className="ap-head">
            <h2 id="ar-title">Add Requirement</h2>
            <button type="button" className="ap-close" aria-label="Close" onClick={onClose}>
              <X size={20} strokeWidth={1.5} />
            </button>
          </div>

          <div className="ap-grid">
            <div className="ap-field">
              <label htmlFor="ar-role">Role *</label>
              <input
                id="ar-role"
                ref={roleRef}
                className={roleMissing ? "is-error" : ""}
                placeholder="e.g. Quality Control Inspector"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-invalid={roleMissing}
              />
              {roleMissing && <span className="ap-err">Enter a role.</span>}
            </div>

            <div className="ap-field">
              <label htmlFor="ar-count">Requested Headcount *</label>
              <input
                id="ar-count"
                type="number"
                min={1}
                className={countInvalid ? "is-error" : ""}
                value={requested}
                onChange={(e) => setRequested(e.target.value)}
                aria-invalid={countInvalid}
              />
              {countInvalid && <span className="ap-err">Enter at least 1.</span>}
            </div>

            <div className="ap-field">
              <label htmlFor="ar-from">Required From</label>
              <input id="ar-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>

            <div className="ap-field">
              <label htmlFor="ar-resp">Responsible</label>
              <div className="ap-select">
                <select id="ar-resp" value={responsible} onChange={(e) => setResponsible(e.target.value)}>
                  {options.map((c) => <option key={c}>{c}</option>)}
                </select>
                <ChevronDown size={18} />
              </div>
            </div>
          </div>

          <div className="ap-field ar-notes">
            <label htmlFor="ar-notes">Notes</label>
            <textarea id="ar-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <button type="submit" className="ap-save">Add Requirement</button>
        </form>
      </div>
    </>,
    document.body,
  );
}

const requirementCss = `
.ap-modal.ar-modal{max-width:580px;padding:20px 22px 20px;border-radius:14px}
.ar-modal .ap-head{margin-bottom:16px}
.ar-modal .ap-head h2{font-size:18px}
.ar-modal .ap-close{width:30px;height:30px;margin-right:0}
.ar-modal .ap-close svg{width:18px;height:18px}
.ar-modal .ap-grid{gap:14px 12px}
.ar-modal .ap-field{gap:5px}
.ar-modal .ap-field label{font-size:12.5px}
.ar-modal .ap-field input,.ar-modal .ap-select select{height:32px;font-size:13px;padding:0 11px}
.ar-modal .ap-select select{padding-right:32px}
.ar-modal .ap-select svg{width:14px;height:14px;right:10px}
.ar-notes{margin-top:14px}
.ar-modal .ap-field textarea{width:100%;min-height:56px;padding:8px 11px;border:1px solid var(--line,#dedcd5);border-radius:6px;background:#fff;font:inherit;font-size:13px;line-height:1.45;color:var(--text,#1c1c1a);outline:none;resize:vertical;box-sizing:border-box}
.ar-modal .ap-field textarea:focus{border-color:var(--green,#1a6b2f);box-shadow:0 0 0 3px rgba(26,107,47,.12)}
.ar-modal .ap-save{margin-top:16px;height:36px;font-size:14px}
`;

/* ---------- Project detail data ---------- */
const DETAIL_TABS = ["General", "Workers", "Workforce Req.", "Contacts", "Accommodation", "Documents", "Tasks & Notes", "History"] as const;
type DetailTab = (typeof DETAIL_TABS)[number];
type WorkerTab = "Current" | "Planned" | "History";
type Tone = "ok" | "info" | "warn" | "bad" | "muted";

interface DetailWorker { name: string; sp: "registered" | "none" | "pending"; role: string; start: string; end: string; accommodation: string }
interface TaskComment { by: string; at: string; text: string }
interface Task {
  title: string;
  description: string;
  linked: string;
  assignee: string;
  creator: string;
  due: string;
  priority: string;
  status: string;
  comments: TaskComment[];
}

interface DetailData {
  address: string;
  endDate: string;
  mainContact: string;
  potentialNote: string;
  notes: string;
  contacts: { name: string; role: string; phone: string; email: string }[];
  current: DetailWorker[];
  planned: DetailWorker[];
  past: DetailWorker[];
  requirements: { role: string; requested: number; filled: number; from: string; responsible: string; status: string; tone: Tone; notes?: string }[];
  accommodation: { facility: string; location: string; residents: number; availability: string }[];
  documents: { title: string; note: string }[];
  tasks: Task[];
  workerHistory: { date: string; event: string }[];
  events: { title: string; note: string }[];
}

const OPEN = "Open-ended";
const NOT_ACC = "Not Accommodated";
const AUTOPARTS_DETAIL: DetailData = {
  address: "Priemyselná 12, 917 01 Trnava",
  endDate: "Ongoing",
  mainContact: "Tomáš Beňo",
  potentialNote: "20 — est. by Jana Kollárová, 15 Aug 2026",
  notes: "Based on the client Q4 volume forecast call",
  contacts: [{ name: "Tomáš Beňo", role: "Site Manager", phone: "+421 900 333 444", email: "t.beno@bosch.sk" }],
  current: [
    { name: "Ivan Petrenko", sp: "none", role: "Production Operator", start: "03 Feb 2025", end: OPEN, accommodation: "Villa Rezidencia Trnava" },
    { name: "Viorel Moldovan", sp: "registered", role: "Packer", start: "19 Mar 2024", end: OPEN, accommodation: NOT_ACC },
    { name: "Nikola Nguyen", sp: "registered", role: "Machine Operator", start: "12 Feb 2024", end: OPEN, accommodation: NOT_ACC },
    { name: "Marko Nguyen", sp: "registered", role: "Production Operator", start: "14 Jul 2025", end: OPEN, accommodation: NOT_ACC },
    { name: "Dragan Pavlović", sp: "registered", role: "Machine Operator", start: "21 Jul 2024", end: OPEN, accommodation: NOT_ACC },
    { name: "Ion Pavlović", sp: "registered", role: "Packer", start: "17 Mar 2025", end: OPEN, accommodation: NOT_ACC },
    { name: "Tomislav Marković", sp: "registered", role: "Production Operator", start: "20 Jun 2025", end: OPEN, accommodation: NOT_ACC },
    { name: "Vlad Vasilev", sp: "registered", role: "Forklift Operator", start: "14 Jun 2024", end: OPEN, accommodation: NOT_ACC },
    { name: "Vlad Bratu", sp: "registered", role: "Assembler", start: "22 Sep 2024", end: OPEN, accommodation: NOT_ACC },
    { name: "Ion Kravets", sp: "registered", role: "Machine Operator", start: "18 Sep 2025", end: OPEN, accommodation: NOT_ACC },
    { name: "Maksym Koval", sp: "registered", role: "Packer", start: "03 Aug 2026", end: OPEN, accommodation: NOT_ACC },
  ],
  planned: [{ name: "Anton Novák", sp: "pending", role: "Production Operator", start: "20 Sep 2026", end: OPEN, accommodation: NOT_ACC }],
  past: [],
  workerHistory: [{ date: "15 Jan 2025", event: "Project created (Active)" }],
  requirements: [
    { role: "Production Operator", requested: 12, filled: 8, from: "20 Sep 2026", responsible: "Jana Kollárová", status: "Partially Filled", tone: "warn" },
    { role: "Forklift Operator", requested: 3, filled: 0, from: "25 Sep 2026", responsible: "Jana Kollárová", status: "Open", tone: "info" },
  ],
  accommodation: [{ facility: "Villa Rezidencia Trnava", location: "Trnava", residents: 1, availability: "38 available of 40" }],
  documents: [
    { title: "Framework Agreement", note: "Signed 03 Feb 2025" },
    { title: "Site Rules & Safety Instructions", note: "Updated 03 Sep 2026" },
  ],
  tasks: [],
  events: [{ title: "Project created", note: "15 Jan 2025 · by Jana Kollárová" }],
};

const PACKAGING_DETAIL: DetailData = {
  address: "Prievidza",
  endDate: "Ongoing",
  mainContact: "—",
  potentialNote: "25",
  notes: "—",
  contacts: [],
  current: [],
  planned: [{ name: "Nguyen Van An", sp: "none", role: "Assembly Line Worker", start: "15 Sep 2026", end: OPEN, accommodation: NOT_ACC }],
  past: [],
  workerHistory: [{ date: "01 Aug 2026", event: "Project created (In Preparation)" }],
  requirements: [
    { role: "Assembly Line Worker", requested: 18, filled: 0, from: "15 Sep 2026", responsible: "Peter Vrábel", status: "Open", tone: "info" },
  ],
  accommodation: [],
  documents: [
    { title: "Framework Agreement", note: "Signed 15 Sep 2026" },
    { title: "Site Rules & Safety Instructions", note: "Updated 03 Sep 2026" },
  ],
  tasks: [
    {
      title: "Prepare Packaging Line B onboarding",
      description: "Coordinate arrival logistics and induction schedule for the first cohort.",
      linked: "Packaging Line B",
      assignee: "Peter Vrábel",
      creator: "Peter Vrábel",
      due: "12 Sep 2026",
      priority: "Medium",
      status: "New",
      comments: [],
    },
  ],
  events: [{ title: "Project created (In Preparation)", note: "01 Aug 2026 · by Peter Vrábel" }],
};

const detailFor = (p: Project): DetailData => {
  if (p.name === "AutoParts Slovakia" || p.pid === "p1") return AUTOPARTS_DETAIL;
  if (p.name === "Packaging Line B" || p.pid === "p4") return PACKAGING_DETAIL;
  return {
    address: p.location,
    endDate: p.status === "Completed" ? "Ended" : "Ongoing",
    mainContact: "—",
    potentialNote: p.potential ? String(p.potential) : "—",
    notes: "—",
    contacts: [], current: [], planned: [], past: [], requirements: [],
    accommodation: [], documents: [], tasks: [],
    workerHistory: [{ date: p.startDate, event: `Project created (${p.status})` }],
    events: [{ title: `Project created (${p.status})`, note: `${p.startDate} · by ${p.coordinator}` }],
  };
};

/* ---------- Task detail modal (Tasks & Notes tab) ---------- */
const TASK_STATUSES = ["New", "In progress", "Done"];
const taskTone = (s: string): Tone => (s === "Done" ? "ok" : s === "In progress" ? "info" : "muted");

function TaskModal({ task, onClose, onStatus, onComment }: {
  task: Task;
  onClose: () => void;
  onStatus: (status: string) => void;
  onComment: (text: string) => void;
}): React.JSX.Element {
  const [text, setText] = useState("");

  // Close on Escape + lock page scroll while open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const post = () => {
    if (!text.trim()) return;
    onComment(text.trim());
    setText("");
  };

  const rows: [string, string][] = [
    ["Description", task.description],
    ["Linked", task.linked],
    ["Assignee", task.assignee],
    ["Creator", task.creator],
    ["Due Date", task.due],
    ["Priority", task.priority],
  ];

  return createPortal(
    <>
      <style>{modalCss}{taskCss}</style>
      <div className="ap-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="ap-modal tk-modal" role="dialog" aria-modal="true" aria-labelledby="tk-title">
          <div className="ap-head">
            <h2 id="tk-title">{task.title}</h2>
            <button type="button" className="ap-close" aria-label="Close" onClick={onClose}>
              <X size={20} strokeWidth={1.5} />
            </button>
          </div>

          <dl className="tk-kv">
            {rows.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </React.Fragment>
            ))}
          </dl>

          <div className="ap-field tk-status">
            <label htmlFor="tk-status">Status</label>
            <div className="ap-select">
              <select id="tk-status" value={task.status} onChange={(e) => onStatus(e.target.value)}>
                {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <ChevronDown size={18} />
            </div>
          </div>

          <h3 className="tk-h">Comments</h3>
          {task.comments.length === 0 ? (
            <p className="tk-empty">No comments yet.</p>
          ) : (
            <ul className="tk-comments">
              {task.comments.map((c, i) => (
                <li key={i}>
                  <strong>{c.by}</strong> <small>{c.at}</small>
                  <p>{c.text}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="tk-add">
            <input
              placeholder="Add a comment..."
              aria-label="Add a comment"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); post(); } }}
            />
            <button type="button" onClick={post}>Post</button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}

const taskCss = `
.ap-modal.tk-modal{max-width:600px;padding:26px 28px 28px}
.tk-modal .ap-head{margin-bottom:22px}
.tk-modal .ap-head h2{font-size:16px}
.tk-kv{display:grid;grid-template-columns:168px 1fr;gap:10px 18px;margin:0 0 20px;font-size:13px;line-height:1.35}
.tk-kv dt{color:var(--muted,#6b6b66)}
.tk-kv dd{margin:0;color:var(--text,#1c1c1a)}
.tk-status{margin-bottom:20px}
.tk-modal .ap-field label{font-size:13px;color:var(--muted,#6b6b66)}
.tk-h{margin:0 0 8px;font-size:14px;font-weight:600;color:var(--text,#1c1c1a)}
.tk-empty{margin:0 0 14px;font-size:13px;color:var(--muted,#6b6b66)}
.tk-comments{list-style:none;margin:0 0 12px;padding:0;display:flex;flex-direction:column;gap:10px}
.tk-comments li{font-size:13px}
.tk-comments small{margin-left:6px;color:var(--muted,#6b6b66)}
.tk-comments p{margin:2px 0 0}
.tk-add{display:flex;align-items:center;gap:12px;height:42px;padding:0 18px;border:1px solid var(--line,#dedcd5);border-radius:8px;background:#faf9f6}
.tk-add input{flex:1;min-width:0;border:0;background:transparent;outline:none;font:inherit;font-size:14px;color:var(--text,#1c1c1a)}
.tk-add button{border:0;background:none;font:inherit;font-size:14px;font-weight:500;color:var(--green,#1a6b2f);cursor:pointer}
.tk-add:focus-within{border-color:var(--green,#1a6b2f)}
@media (max-width:640px){.tk-kv{grid-template-columns:1fr;gap:2px 0}.tk-kv dd{margin-bottom:8px}}
`;

function Pill({ tone = "muted", dot = true, children }: { tone?: Tone; dot?: boolean; children: React.ReactNode }): React.JSX.Element {
  return <span className={`pd-pill is-${tone}${dot ? "" : " no-dot"}`}>{children}</span>;
}

/* ---------- Font: Inter (same as the live site) ---------- */
// The modals render through a portal into <body>, i.e. outside .sm-app, so they get the same rule via .ap-backdrop.
const fontCss = `
.sm-app,
.sm-app *,
.sm-app button,
.sm-app input,
.sm-app select,
.sm-app textarea,
.ap-backdrop,
.ap-backdrop *,
.ap-backdrop button,
.ap-backdrop input,
.ap-backdrop select,
.ap-backdrop textarea{
  font-family: 'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
}
`;

/* ---------- Project detail page ---------- */
export function ProjectDetail({ project, id, coordinators, onBack, onStats, onDaily, onSave, onOpenWorker }: {
  project: Project;
  id: string;
  coordinators: string[];
  onBack: () => void;
  onStats: () => void;
  onDaily: () => void;
  onSave: (patch: ProjectPatch) => void;
  onOpenWorker: (w: WorkerRef) => void;
}): React.JSX.Element {
  const d = detailFor(project);
  const [tab, setTab] = useState<DetailTab>("General");
  const [wTab, setWTab] = useState<WorkerTab>("Current");
  const [editOpen, setEditOpen] = useState(false);

  // Workforce requirements: seeded from the project data, then extended by the Add Requirement dialog
  const [reqs, setReqs] = useState<DetailData["requirements"]>(d.requirements);
  const [reqOpen, setReqOpen] = useState(false);

  // Tasks: seeded from the project data; the Task dialog changes status and adds comments
  const [tasks, setTasks] = useState<Task[]>(d.tasks);
  const [taskIdx, setTaskIdx] = useState<number | null>(null);
  const patchTask = (i: number, fn: (t: Task) => Task) => setTasks((l) => l.map((t, j) => (j === i ? fn(t) : t)));

  const addRequirement = (r: NewRequirementInput) => {
    setReqs((list) => [
      ...list,
      {
        role: r.role,
        requested: r.requested,
        filled: 0,
        from: r.from ? fmtDate(r.from) : "—",
        responsible: r.responsible,
        status: "Open",
        tone: "info",
        notes: r.notes || undefined,
      },
    ]);
    setReqOpen(false);
  };

  const statusTone: Tone = project.status === "Active" ? "ok" : project.status === "In preparation" ? "warn" : "muted";
  const endLabel = project.endDate ? fmtDate(project.endDate) : d.endDate;
  const workerRows = wTab === "Current" ? d.current : wTab === "Planned" ? d.planned : d.past;
  const spPill = (sp: DetailWorker["sp"]) =>
    sp === "registered" ? <Pill tone="ok">SP – Registered</Pill>
      : sp === "none" ? <Pill tone="bad">SP – No evidence</Pill>
      : <Pill tone="warn">SP – Pending</Pill>;

  const general: [string, string][] = [
    ["Project ID", id],
    ["Client Company", project.client],
    ["Industry", project.industry],
    ["Full Address", d.address],
    ["Engagement Start", project.startDate],
    ["Engagement End", endLabel],
    ["Coordinator", project.coordinator],
    ["Main Contact", d.mainContact],
    ["Potential Additional Headcount", d.potentialNote],
    ["Notes", d.notes],
  ];

  return (
    <>
      <style>{fontCss}</style>
      <nav className="pj-crumb pd-crumb" aria-label="Breadcrumb">
        <Link to="/admin">Home</Link>
        <ChevronRight size={14} />
        <a href="/admin/projects" onClick={(e) => { e.preventDefault(); onBack(); }}>Projects</a>
        <ChevronRight size={14} />
        <b>{project.name}</b>
      </nav>

      <section className="sm-card pd-head">
        <div className="pd-icon">
          <img
            src="/images/project.svg"
            alt=""
            aria-hidden="true"
            width={56}
            height={56}
            style={{ display: "block" }}
          />
        </div>
        <div className="pd-main">
          <h1>{project.name}</h1>
          <p className="pd-sub">
            {project.client} · {project.location} · {project.startDate} – {project.endDate ? fmtDate(project.endDate) : project.status === "Completed" ? "ended" : "ongoing"}
          </p>
          <div className="pd-pills">
            <Pill tone={statusTone}>{project.status}</Pill>
            <Pill>Coordinator: {project.coordinator}</Pill>
            <Pill tone="info">{project.assigned} assigned</Pill>
            <Pill>{project.confirmed} additional required</Pill>
          </div>
        </div>
        <div className="pd-actions">
          <button type="button" className="sm-btn sm-btn-outline" onClick={onStats}>
            <img
              src="/images/statistics.svg"
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              style={{ display: "block", flex: "none" }}
            />{" "}
            Statistics
          </button>
          <button type="button" className="sm-btn sm-btn-outline" onClick={onDaily}>
            <img
              src="/images/status.svg"
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              style={{ display: "block", flex: "none" }}
            />{" "}
            Daily work status
          </button>
          <button type="button" className="sm-btn sm-btn-outline" onClick={() => setEditOpen(true)}>
            <img
              src="/images/edit.svg"
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              style={{ display: "block", flex: "none" }}
            />{" "}
            Edit
          </button>
        </div>
      </section>

      <div className="pj-tabs pd-tabs" role="tablist">
        {DETAIL_TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "is-active" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === "General" && (
        <section className="sm-card pd-panel">
          <dl className="pd-kv">
            {general.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd className={k === "Notes" ? "is-muted" : ""}>{v}</dd>
              </React.Fragment>
            ))}
          </dl>
        </section>
      )}

      {tab === "Workers" && (
        <section className="sm-card pd-panel">
          <div className="pj-tabs pd-tabs pd-subtabs" role="tablist">
            {(["Current", "Planned", "History"] as WorkerTab[]).map((t) => {
              const n = t === "Current" ? ` (${d.current.length})` : t === "Planned" ? ` (${d.planned.length})` : "";
              return (
                <button key={t} role="tab" aria-selected={wTab === t} className={wTab === t ? "is-active" : ""} onClick={() => setWTab(t)}>
                  {t}{n}
                </button>
              );
            })}
          </div>
          {wTab === "History" ? (
            <div className="sm-table-wrap">
              <table className="sm-table pd-table">
                <thead><tr><th>Date</th><th>Event</th></tr></thead>
                <tbody>
                  {d.workerHistory.length === 0 ? (
                    <tr><td colSpan={2} className="pd-none">No history yet.</td></tr>
                  ) : d.workerHistory.map((h) => (
                    <tr key={h.date + h.event}><td>{h.date}</td><td>{h.event}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table pd-table">
                <thead>
                  <tr><th>Worker</th><th>SP</th><th>Role</th><th>Start</th><th>Planned/Actual End</th><th>Accommodation</th></tr>
                </thead>
                <tbody>
                  {workerRows.length === 0 && (
                    <tr><td colSpan={6} className="pd-none">No workers in this view.</td></tr>
                  )}
                  {workerRows.map((w) => (
                    <tr key={w.name}>
                      <td>
                        <button
                          type="button"
                          className="pj-link"
                          onClick={() => onOpenWorker({ name: w.name, role: w.role, project: project.name })}
                        >
                          <strong>{w.name}</strong>
                        </button>
                      </td>
                      <td>{spPill(w.sp)}</td>
                      <td>{w.role}</td>
                      <td>{w.start}</td>
                      <td>{w.end}</td>
                      <td>
                        {w.accommodation === NOT_ACC ? (
                          w.accommodation
                        ) : (
                          <Link className="pd-facility" to={facilityLink(w.accommodation)}>
                            {w.accommodation}
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Workforce Req." && (
        <section className="sm-card pd-panel">
          <div className="pd-panel-head">
            <h3>Workforce Requirements</h3>
            <button type="button" className="sm-btn sm-btn-outline" onClick={() => setReqOpen(true)}>
              <Plus size={16} /> Add Requirement
            </button>
          </div>
          {reqs.length === 0 ? (
            <p className="pd-empty">No requirements added yet.</p>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table pd-table">
                <thead>
                  <tr><th>Role</th><th>Requested</th><th>Filled</th><th>Remaining</th><th>Required From</th><th>Responsible</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {reqs.map((r, i) => (
                    <tr key={r.role + i}>
                      <td>{r.role}</td>
                      <td>{r.requested}</td>
                      <td>{r.filled}</td>
                      <td>{r.requested - r.filled}</td>
                      <td>{r.from}</td>
                      <td>{r.responsible}</td>
                      <td><Pill tone={r.tone}>{r.status}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "Contacts" && (
        <section className="sm-card pd-panel">
          {d.contacts.length === 0 ? <p className="pd-empty">No linked contacts yet.</p> : d.contacts.map((c) => (
            <div key={c.email} className="pd-item">
              <strong>{c.name}</strong>
              <span>{c.role} · {c.phone} · {c.email}</span>
            </div>
          ))}
        </section>
      )}

      {tab === "Accommodation" && (
        <section className="sm-card pd-panel">
          <div className="sm-table-wrap">
              <table className="sm-table pd-table">
                <thead><tr><th>Facility</th><th>Location</th><th>This Project's Residents</th><th>Facility Availability</th></tr></thead>
                <tbody>
                  {d.accommodation.length === 0 && (
                    <tr><td colSpan={4} className="pd-none">No linked facilities.</td></tr>
                  )}
                  {d.accommodation.map((a) => (
                    <tr key={a.facility}>
                      <td>
                        <Link className="pd-facility" to={facilityLink(a.facility)}>
                          {a.facility}
                        </Link>
                      </td>
                      <td>{a.location}</td>
                      <td>{a.residents}</td>
                      <td>{a.availability}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        </section>
      )}

      {tab === "Documents" && (
        <section className="sm-card pd-panel">
          {d.documents.length === 0 ? <p className="pd-empty">No documents uploaded yet.</p> : d.documents.map((x) => (
            <div key={x.title} className="pd-item">
              <strong>{x.title}</strong>
              <span>{x.note}</span>
            </div>
          ))}
        </section>
      )}

      {tab === "Tasks & Notes" && (
        <section className="sm-card pd-panel">
          {tasks.length === 0 ? <p className="pd-empty pd-flat">No open tasks linked to this project.</p> : tasks.map((t, i) => (
            <button key={t.title} type="button" className="pd-item pd-task pd-task-btn" onClick={() => setTaskIdx(i)}>
              <div className="pd-task-main">
                <strong>{t.title} — {t.linked}</strong>
                <span>Due {t.due} · {t.priority} priority · Assignee: {t.assignee}</span>
              </div>
              <Pill tone={taskTone(t.status)}>{t.status}</Pill>
            </button>
          ))}
        </section>
      )}

      {tab === "History" && (
        <section className="sm-card pd-panel">
          {d.events.map((e) => (
            <div key={e.title + e.note} className="pd-item">
              <strong>{e.title}</strong>
              <span>{e.note}</span>
            </div>
          ))}
        </section>
      )}

      {editOpen && (
        <EditProjectModal
          project={project}
          coordinators={coordinators}
          onClose={() => setEditOpen(false)}
          onSave={(patch) => { onSave(patch); setEditOpen(false); }}
        />
      )}

      {taskIdx !== null && tasks[taskIdx] && (
        <TaskModal
          task={tasks[taskIdx]}
          onClose={() => setTaskIdx(null)}
          onStatus={(status) => patchTask(taskIdx, (t) => ({ ...t, status }))}
          onComment={(text) =>
            patchTask(taskIdx, (t) => ({ ...t, comments: [...t.comments, { by: CONFIRMER, at: stamp(), text }] }))
          }
        />
      )}

      {reqOpen && (
        <AddRequirementModal
          coordinators={coordinators}
          defaultResponsible={project.coordinator}
          onClose={() => setReqOpen(false)}
          onSave={addRequirement}
        />
      )}
    </>
  );
}
export default ProjectDetail;
