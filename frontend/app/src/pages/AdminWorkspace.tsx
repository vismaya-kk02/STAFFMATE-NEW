import React, { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { useAppTheme } from "../theme/ThemeContext";
import Sidebar from "../portals/admin/crm/components/Sidebar";
import TopBar from "../portals/admin/crm/components/Topbar";

export { OverviewContent } from "../portals/admin/crm/pages/OverviewPage";

const Footer: React.FC = () => (
  <footer className="sm-footer">
    <span className="sm-footer-left">
      © 2026 <b>Staffmate s.r.o.</b> All rights reserved.
      <span className="sm-dev">Developed by <b>Kiwisoft</b> for Staffmate</span>
    </span>
    <span className="sm-footer-right">
      <a href="#">Privacy</a>
      <a href="#">Terms</a>
      <span className="sm-version">Staffmate Workforce CRM · Version 1.0.0 · Prototype 4.0</span>
    </span>
  </footer>
);

type SurfaceKind = "neutral" | "danger" | "warn";
type Rgba = [number, number, number, number];

const colourCache = new Map<string, Rgba | null>();
let colourCtx: CanvasRenderingContext2D | null = null;

const toRgba = (css: string): Rgba | null => {
  const cached = colourCache.get(css);
  if (cached !== undefined) return cached;

  let out: Rgba | null = null;
  const m = css.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (![r, g, b, a].some((v) => Number.isNaN(v))) out = [r, g, b, a];
  } else {
    try {
      if (!colourCtx) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        colourCtx = canvas.getContext("2d", { willReadFrequently: true });
      }
      if (colourCtx) {
        colourCtx.clearRect(0, 0, 1, 1);
        colourCtx.fillStyle = "rgba(0,0,0,0)";
        colourCtx.fillStyle = css;
        colourCtx.fillRect(0, 0, 1, 1);
        const d = colourCtx.getImageData(0, 0, 1, 1).data;
        out = [d[0], d[1], d[2], d[3] / 255];
      }
    } catch {
      out = null;
    }
  }
  colourCache.set(css, out);
  return out;
};

const luminance = ([r, g, b]: Rgba) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

const classifyElement = (el: HTMLElement): SurfaceKind | null => {
  const cs = getComputedStyle(el);
  const bg = toRgba(cs.backgroundColor);
  if (!bg || bg[3] < 0.5) return null;
  const [r, g, b] = bg;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);


  if (r >= 235 && g >= 200 && g <= 240 && Math.abs(g - b) <= 14 && r - g >= 12) return "danger";
  if (r >= 240 && g >= 222 && b >= 185 && b <= 228 && r - b >= 24 && g - b >= 8) return "warn";
  if (min >= 205 && max - min <= 24) return "neutral";
  if (luminance(bg) > 0.72) {
    const text = toRgba(cs.color);
    if (text && luminance(text) > 0.6) return "neutral";
  }
  return null;
};

const SKIP_TAGS = new Set(["HTML", "BODY", "STYLE", "SCRIPT", "IMG", "IFRAME", "CANVAS", "VIDEO"]);

const markLightSurfaces = (root: HTMLElement) => {
  const nodes: HTMLElement[] = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
  for (const el of nodes) {
    if (el instanceof SVGElement || SKIP_TAGS.has(el.tagName)) continue;
    if (el.hasAttribute("data-dm-surface")) continue;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) continue;
    const kind = classifyElement(el);
    if (kind) el.setAttribute("data-dm-surface", kind);
  }
};

function useDarkSurfaceFix(dark: boolean) {
  useEffect(() => {
    if (!dark) {
      document
        .querySelectorAll("[data-dm-surface]")
        .forEach((el) => el.removeAttribute("data-dm-surface"));
      return;
    }

    let timer: number | undefined;
    const pending = new Set<HTMLElement>();

    const run = () => {
      timer = undefined;
      pending.forEach((n) => n.isConnected && markLightSurfaces(n));
      pending.clear();
    };
    const schedule = (n: Node) => {
      if (!(n instanceof HTMLElement)) return;
      pending.add(n);
      if (timer === undefined) timer = window.setTimeout(run, 60);
    };

    document.documentElement.setAttribute("data-dm-fix", "on");
    schedule(document.body);
    const rescans = [300, 900, 2000].map((ms) =>
      window.setTimeout(() => schedule(document.body), ms)
    );

    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "childList") r.addedNodes.forEach(schedule);
        else schedule(r.target);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });

    return () => {
      observer.disconnect();
      rescans.forEach((t) => window.clearTimeout(t));
      document.documentElement.removeAttribute("data-dm-fix");
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [dark]);
}

export default function AdminWorkspace(): React.JSX.Element {
  const { mode } = useAppTheme();
  useDarkSurfaceFix(mode === "dark");
  return (
    <div className="sm-app">
      <style>{css}</style>
      <Sidebar />
      <div className="sm-main">
        <TopBar />
        <main className="sm-content">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}

const css = `
:root{
  --font-body: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', Roboto, sans-serif;
  --green:#1b6b2f; --green-soft:#e3f0e0; --on-green:#ffffff;
  --bg:#f5f4f0; --card:#ffffff; --surface-2:#faf9f6;
  --line:#e4e2dc; --text:#1c1c1a; --muted:#5f5e58;
  --danger:#b81d1d; --danger-bg:#fbe4e4;
  --warn-text:#9a5b00; --warn-bg:#fdeccf; --warn-pill-bg:#f6ecdb; --warn-pill-text:#8a5a00;
  --hover:#ecebe6; --hover-soft:#f6f6f4;
  --shadow:0 16px 40px rgba(20,30,20,.16); --overlay:rgba(25,31,26,.34);
}


html, body, #root{font-family:var(--font-body)}
button, input, select, textarea{font-family:inherit}

.sm-app{

  --green:#1b6b2f; --green-soft:#e3f0e0; --on-green:#ffffff;
  --bg:#f5f4f0; --card:#ffffff; --surface-2:#faf9f6;
  --line:#e4e2dc; --text:#1c1c1a; --muted:#5f5e58;
  --danger:#b81d1d; --danger-bg:#fbe4e4;
  --warn-text:#9a5b00; --warn-bg:#fdeccf; --warn-pill-bg:#f6ecdb; --warn-pill-text:#8a5a00;
  --hover:#ecebe6; --hover-soft:#f6f6f4;
  --shadow:0 16px 40px rgba(20,30,20,.16); --overlay:rgba(25,31,26,.34);
  --sb-w:clamp(232px, 19vw, 293px);
  --pad-x:clamp(16px, 2.4vw, 38px);
  --fs-base:clamp(14px, 0.84vw + 0.1rem, 16px);
  --fs-sm:clamp(13px, 0.78vw, 15px);
  position:fixed; inset:0; z-index:1; display:flex; width:100%; height:100%;
  margin:0; padding:0; max-width:none; text-align:left; font-size:var(--fs-base); line-height:1.4;
  font-family:var(--font-body); -webkit-font-smoothing:antialiased;
  color:var(--text); background:var(--bg); overflow:hidden;
}
.sm-app *{box-sizing:border-box}
.sm-app h1,.sm-app h3,.sm-app p{margin:0;padding:0}
.sm-app ul,.sm-app hr{margin:0;padding:0}
.sm-app a{color:inherit;text-decoration:none}
.sm-app button{font:inherit;color:inherit;cursor:pointer;background:none;border:0}
.sm-app input,.sm-app select,.sm-app textarea{font-family:inherit}
.sm-avatar{width:35px;height:34px;border-radius:50%;background:#0b4b1b;color:#b9f1be;font-weight:700;display:grid;place-items:center;font-size:13px;flex:none}
.sm-main{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}
.sm-content{flex:1;min-height:0;overflow-y:auto;padding:19px var(--pad-x);scrollbar-color:var(--line) transparent}
.sm-crumb{font-size:var(--fs-base);font-weight:600;margin-bottom:11px}
.sm-title-row{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px 20px;margin-bottom:21px}
.sm-title-text{flex:1 1 380px;min-width:0}
.sm-title-row h1{font-size:clamp(24px,1.6vw + .5rem,24px);font-weight:600;letter-spacing:-.4px}
.sm-title-row p{margin-top:5px;font-size:var(--fs-base);color: #fff;}
.sm-title-row p b{color:var(--muted);white-space:nowrap}
.sm-title-actions{display:flex;gap:11px;flex:none}
.sm-btn{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 12px;border-radius:8px;font-size:14px;font-weight:600;flex:none;white-space:nowrap}
.sm-btn-outline{background:var(--card)!important;color:var(--text)!important;border:1px solid var(--line)!important}
.sm-btn-primary{background:var(--green)!important;color:var(--on-green)!important;font-weight:600}

.sm-card{background:var(--card);border:1px solid var(--line);border-radius:14px}


.sm-stat-group{display:grid;grid-template-columns:repeat(var(--cols,5),minmax(0,1fr));margin-bottom:19px;overflow:hidden}
.sm-stat{padding:18px clamp(14px,1.5vw,22px);border-left:1px solid var(--line);min-height:120px;min-width:0}
.sm-stat:first-child{border-left:0}
.sm-stat-title{font-size:var(--fs-base);color:var(--muted);font-weight:500;min-height:22px;line-height:1.3}
.sm-stat-value{font-size:clamp(26px,1.8vw + .4rem,32px);font-weight:600;line-height:1.15;margin:3px 0}
.sm-stat-value.is-danger{color:var(--danger)}
.sm-stat-caption{font-size:var(--fs-sm);color:var(--muted);line-height:1.35}


.sm-footer{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 16px;padding:8px var(--pad-x);min-height:54px;border-top:1px solid var(--line);background:var(--card);font-size:var(--fs-sm);color:var(--muted);flex:none}
.sm-footer b{color:var(--text)}
.sm-footer-left{display:inline-flex;flex-wrap:wrap;align-items:center;gap:0 18px;min-width:0}
.sm-dev{margin-left:0}
.sm-footer-right{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;min-width:0}
.sm-app .sm-footer a{white-space:nowrap;color:var(--muted)}
.sm-app .sm-footer a:hover{color:var(--text)}
.sm-version{border:1px solid var(--line);background:var(--surface-2);color:var(--muted);border-radius:999px;padding:6px 14px;white-space:nowrap}

.sm-pill{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;font-size:14px;font-weight:600;white-space:nowrap}
.sm-pill::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.sm-pill.ok{background:var(--green-soft);color:var(--green)}
.sm-pill.bad{background:var(--danger-bg);color:var(--danger)}
.sm-pill.warn{background:var(--warn-pill-bg);color:var(--warn-pill-text)}
.sm-btn-sm{height:26px;padding:0 14px;font-size:13px !important;font-weight:600 !important}
.sm-table-wrap{overflow-x:auto}
.sm-table{width:100%;min-width:520px;border-collapse:collapse;text-align:left}
.sm-table th{font-size:14px;font-weight:500;color:var(--muted);padding:10px 8px;border-bottom:1px solid var(--line)}
.sm-table td{padding:12px 8px;font-size:var(--fs-base);color:var(--text);border-bottom:1px solid var(--line);vertical-align:middle}
.sm-table tr:last-child td{border-bottom:0}
.sm-table strong{display:block;font-size:var(--fs-base);font-weight:600;color:var(--text)}
.sm-table small{display:block;font-size:var(--fs-sm);color:var(--muted)}
@media (max-width:1400px){
  .sm-dev{display:none}
  .sm-stat{padding:16px 14px;min-height:112px}
}
@media (max-width:900px){
  .sm-stat-group{grid-template-columns:repeat(2,minmax(0,1fr))}
  .sm-stat:nth-child(odd){border-left:0}
  .sm-stat:nth-child(n+3){border-top:1px solid var(--line)}
  .sm-version{display:none}
}
html[data-theme="dark"],
html[data-theme="dark"] .sm-app{
  --green:#79c995; --green-soft:#263d2d; --on-green:#0f2416;
  --bg:#0f1511; --card:#131a15; --surface-2:#18211b;
  --line:#2b382f; --text:#edf2ee; --muted:#b2bdb5;
  --danger:#ff8585; --danger-bg:#482727;
  --warn-text:#ffd98a; --warn-bg:#66480a; --warn-pill-bg:#4f3a0a; --warn-pill-text:#ffd98a;
  --hover:#222e26; --hover-soft:#1a241d;
  --shadow:0 16px 40px rgba(0,0,0,.55); --overlay:rgba(0,0,0,.6);
}
html[data-theme="dark"] .sm-app .sm-footer{
  background:var(--card)!important;
  color:var(--text);
}
html[data-theme="dark"] .sm-app .sm-card{
  background:var(--card)!important;
  color:var(--text);
  border-color:var(--line);
}
html[data-theme="dark"] .sm-app input,
html[data-theme="dark"] .sm-app select,
html[data-theme="dark"] .sm-app textarea{
  background-color:var(--surface-2);
  color:var(--text);
  border-color:var(--line);
} 
html[data-theme="dark"] .sm-app input::placeholder,
html[data-theme="dark"] .sm-app textarea::placeholder{
  color:var(--muted);
  opacity:1;
}
html[data-theme="dark"] .sm-app .sm-table th{background:var(--surface-2);color:var(--muted)}
html[data-theme="dark"] .sm-app .sm-table tr:hover{background:var(--surface-2)}
html[data-theme="dark"] :is(
  [class*="card"], [class*="panel"], [class*="modal"], [class*="dialog"],
  [class*="popup"], [class*="popover"], [class*="drawer"], [class*="sheet"], [class*="box"]
):not([class*="overlay"]):not([class*="backdrop"]):not([class*="pill"]):not([class*="badge"]):not([class*="checkbox"]):not(svg):not(img){
  background-color:var(--card);
  color:var(--text);
  border-color:var(--line);
}
html[data-theme="dark"] :is(
  [class*="search"], [class*="toggle"], [class*="segment"], [class*="toolbar"], [class*="filter"]
):not(input):not(svg):not(img):not(.sm-nav-search-head):not(.sm-search){
  background-color:var(--surface-2);
  color:var(--text);
  border-color:var(--line);
}
html[data-theme="dark"] :is(h1,h2,h3,h4,h5,h6,strong,b,th,td,label,dt,dd,legend){
  color:inherit;
}
html[data-theme="dark"] textarea,
html[data-theme="dark"] select,
html[data-theme="dark"] input:not([type="checkbox"]):not([type="radio"]){
  background-color:var(--surface-2);
  color:var(--text);
  border-color:var(--line);
}
html[data-theme="dark"] :is(.sm-search, [class*="search"]) input{
  background-color:transparent;
}
html[data-theme="dark"] input::placeholder,
html[data-theme="dark"] textarea::placeholder{color:var(--muted);opacity:1}


html[data-theme="dark"] [data-dm-surface="neutral"]{
  background-color:var(--surface-2)!important;
  color:var(--text);
}

html[data-theme="dark"] [data-dm-surface="danger"]{
  background-color:#9f1c1c!important;
  border-color:#b92a2a!important;
}
html[data-theme="dark"] [data-dm-surface="danger"],
html[data-theme="dark"] [data-dm-surface="danger"] {color:#fff!important}

html[data-theme="dark"] [data-dm-surface="warn"]{
  background-color:var(--warn-bg)!important;
}
html[data-theme="dark"] [data-dm-surface="warn"],
html[data-theme="dark"] [data-dm-surface="warn"] *{color:var(--warn-text)!important}


html[data-theme="dark"] :is(tr, li, [role="row"], [role="option"], [class*="row"], [class*="item"]):hover,
html[data-theme="dark"] tr:hover > :is(td, th){
  background-color:var(--hover-soft)!important;
  color:var(--text);
}


html[data-theme="dark"] :is(button, a)[class*="outline"],
html[data-theme="dark"] :is(button, a)[class*="edit"],
html[data-theme="dark"] :is(button, a)[class*="ghost"],
html[data-theme="dark"] :is(button, a)[class*="secondary"]{
  background-color:var(--card);
  color:var(--text);
  border-color:var(--line);
}

/* ---- "As of date" dialog (AsOfDateDialog.tsx) ---- */
.MuiPaper-root.asof-paper{width:min(680px,92vw);border-radius:16px;background-color:var(--card);background-image:none;color:var(--text)}
html[data-theme="dark"] .MuiPaper-root.asof-paper{border:1px solid var(--line);color-scheme:dark}
.MuiBackdrop-root.asof-backdrop{background-color:rgba(15,23,20,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}

.asof-head{display:flex;justify-content:space-between;align-items:center;padding:24px 24px 12px}
.asof-title{margin:0;font-size:18px;font-weight:600;color:var(--text)}
.MuiButtonBase-root.asof-close{width:36px;height:36px;padding:0;border-radius:8px;color:var(--text);background:rgba(0,0,0,.05);transition:background-color .15s ease}
.MuiButtonBase-root.asof-close:hover{background:rgba(0,0,0,.1)}
.MuiButtonBase-root.asof-close:focus-visible{outline:2px solid var(--green);outline-offset:2px}
html[data-theme="dark"] .MuiButtonBase-root.asof-close{background:rgba(255,255,255,.1)}
html[data-theme="dark"] .MuiButtonBase-root.asof-close:hover{background:rgba(255,255,255,.18)}

.asof-content{padding:8px 24px 24px}
.asof-label{display:block;margin-bottom:6px;font-size:13px;color:#3c3c3c}
html[data-theme="dark"] .asof-label{color:#c2c9bb}
.asof-field .MuiOutlinedInput-root{border-radius:8px;background-color:#fff}
.asof-field .MuiInputBase-input{font-size:13px;padding:10.5px 12px}
html[data-theme="dark"] .asof-field .MuiOutlinedInput-root{background-color:var(--surface-2);color:var(--text)}
html[data-theme="dark"] .asof-field .MuiOutlinedInput-notchedOutline{border-color:var(--line)}
html[data-theme="dark"] .asof-field .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline{border-color:var(--green)}
.asof-body{margin:16px 0 0;font-size:13px;line-height:1.6;color:#6b6b6b}
html[data-theme="dark"] .asof-body{color:var(--muted)}
.asof-actions{margin-top:16px}
.MuiButton-root.asof-apply{padding:6px 20px;border-radius:8px;font-size:14px;font-weight:600;text-transform:none;background-color:#14632c;color:#fff;box-shadow:none}
.MuiButton-root.asof-apply:hover{background-color:#0f4f23}
html[data-theme="dark"] .MuiButton-root.asof-apply{background-color:var(--green);color:#08390f}
html[data-theme="dark"] .MuiButton-root.asof-apply:hover{background-color:#6bbd89}
`;
