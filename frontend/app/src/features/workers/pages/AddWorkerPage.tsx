import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Alert, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, IconButton, MenuItem, Table, TableBody,
  TableCell, TableHead, TableRow, TextField,
  type TextFieldProps,
} from '@mui/material';
import { useColorScheme, useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import SendIcon from '@mui/icons-material/Send';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

/* ---------- types & constants ---------- */

type Yes = 'Yes' | 'No';

interface WorkerForm {
  firstName: string; surname: string; internalId: string; dob: string;
  nationality: string; photo: File | null;
  telephone: string; email: string; address: string;
  emergencyName: string; emergencyPhone: string;
  coordinator: string; arrivalDate: string; workStart: string;
  intendedProject: string; coordinatorInterest: Yes;
  employmentRelationship: string; employmentStart: string;
  spEffectiveFrom: string; spEvidence: File | null; spVerified: boolean;
  project: string; role: string; assignmentStart: string;
  facility: string; stayStart: string; plannedDeparture: string;
  notes: string;
}

const EMPTY: WorkerForm = {
  firstName: '', surname: '', internalId: '', dob: '', nationality: '', photo: null,
  telephone: '', email: '', address: '', emergencyName: '', emergencyPhone: '',
  coordinator: 'Jana Kollárová', arrivalDate: '', workStart: '', intendedProject: '',
  coordinatorInterest: 'No', employmentRelationship: 'Not yet started',
  employmentStart: '', spEffectiveFrom: '', spEvidence: null, spVerified: false,
  project: '', role: '', assignmentStart: '', facility: '', stayStart: '',
  plannedDeparture: '', notes: '',
};

const COORDINATORS = ['Jana Kollárová', 'Peter Novák'];
const PROJECTS = ['Assembly Line A', 'Warehouse North', 'Packaging Plant'];
const FACILITIES = ['Dormitory 1', 'Dormitory 2', 'Apartment block B'];
const EMPLOYMENT = ['Not yet started', 'Employed', 'Agency contract', 'Terminated'];
const DOC_CATEGORIES = [
  'Employment Contract', 'Passport', 'TRC / Residence Card',
  'Authority Approval Statement', 'Accommodation Agreement', 'Insurance Certificate',
] as const;

const STEPS = [
  { label: '1. Identification', icon: <img src="/images/identification.svg" alt="Identification" width={16} height={16} /> },
  { label: '2. Contact', icon: <img src="/images/contact.svg" alt="Contact" width={16} height={16} /> },
  { label: '3. Preparation', icon: <img src="/images/preparation.svg" alt="Preparation" width={16} height={16} /> },
  { label: '4. Employment & SP', icon: <img src="/images/employment.svg" alt="Employment & SP" width={16} height={16} /> },
  { label: '5. Assignment', icon: <img src="/images/assignment.svg" alt="Assignment" width={16} height={16} /> },
  { label: '6. Accommodation', icon: <img src="/images/accomodation.svg" alt="Accommodation" width={16} height={16} /> },
  { label: '7. Documents', icon: <img src="/images/document.svg" alt="Documents" width={16} height={16} /> },
  { label: '8. Summary', icon: <img src="/images/summary.svg" alt="Summary" width={16} height={16} /> },
];

// the dropdown menus open in a portal outside the dialog, so they get their own class
const MENU_PROPS = { className: 'aw-menu' };

/* ---------- theme mode ----------
 * Single source of truth: the app's existing MUI theme.
 * - If the app uses MUI colour schemes (CSS variables), useColorScheme() knows the live scheme.
 * - Otherwise the classic theme.palette.mode is used.
 * The result is written to the dialog as data-aw-mode, and ONLY that attribute scopes dark styles.
 * Nothing here changes the app theme; clicking a step only changes `step`.
 */
function useDialogMode(): 'light' | 'dark' {
  const theme = useTheme();
  const { colorScheme } = useColorScheme();
  return (colorScheme ?? theme.palette.mode) === 'dark' ? 'dark' : 'light';
}

/* ---------- small helpers ---------- */

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="aw-field">
      <div className="aw-label">{label}{required && ' *'}</div>
      {children}
    </div>
  );
}

const Grid2 = ({ children }: { children: ReactNode }) => <div className="aw-grid2">{children}</div>;

function FileInput({ file, onChange, accept }: { file: File | null; onChange: (f: File | null) => void; accept?: string }) {
  return (
    <div className="aw-file">
      <input type="file" accept={accept} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      {file && <span className="aw-file-name">{file.name}</span>}
    </div>
  );
}

const note = (text: string) => <p className="aw-note">{text}</p>;

type Tone = 'ok' | 'warn' | 'bad';

function spBadge(f: WorkerForm): { text: string; tone: Tone } {
  if (!f.spEvidence) return { text: 'SP – Not Registered', tone: 'bad' };
  if (!f.spVerified) return { text: 'SP – Pending verification', tone: 'warn' };
  if (!f.spEffectiveFrom) return { text: 'SP – Verified, no effective date', tone: 'warn' };
  return { text: 'SP – Registered', tone: 'ok' };
}

/* ---------- page ---------- */

interface Props {
  /** Optional. If omitted, the component manages its own open/closed state. */
  open?: boolean;
  onClose?: () => void;
  onSaved?: (worker: WorkerForm, status: 'Draft' | 'Pending Review') => void;
}

export default function AddWorkerPage({ open, onClose, onSaved }: Props) {
  /* Close handling:
     - controlled: parent passes `open` -> parent's value wins, and its onClose is called
     - standalone: no `open` prop -> the dialog closes itself via internal state */
  const [internalOpen, setInternalOpen] = useState(true);
  const isOpen = open ?? internalOpen;
  const handleClose = () => {
    setInternalOpen(false);
    onClose?.();
  };

  const mode = useDialogMode();

  const [form, setForm] = useState<WorkerForm>(EMPTY);
  const [docs, setDocs] = useState<Record<string, File | null>>({});
  /* Wizard step is stored PER THEME MODE, so light and dark navigate independently.
     - both modes start on Identification (index 0)
     - `step` is always the active mode's step; `setStep` writes only to the active mode
     - switching theme just changes `mode`, so each mode's last step is restored untouched */
  const [stepByMode, setStepByMode] = useState<Record<'light' | 'dark', number>>({ light: 0, dark: 0 });
  const step = stepByMode[mode];
  const setStep = (next: number | ((s: number) => number)) =>
    setStepByMode((prev) => ({
      ...prev,
      [mode]: typeof next === 'function' ? next(prev[mode]) : next,
    }));
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // a validation message belongs to the theme view it was raised in
  useEffect(() => { setError(null); }, [mode]);
  const dropRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const addTarget = useRef<string>('');

  const set = <K extends keyof WorkerForm>(k: K, v: WorkerForm[K]) => setForm((p) => ({ ...p, [k]: v }));
  const text = (k: keyof WorkerForm): TextFieldProps => ({
    value: form[k] as string,
    onChange: (e) => set(k, e.target.value as never),
    fullWidth: true,
    size: 'small',
    className: 'aw-input',
    slotProps: { select: { MenuProps: MENU_PROPS } },
  });
  const date = (k: keyof WorkerForm): TextFieldProps => ({
    ...text(k),
    type: 'date',
  });

  const uploaded = DOC_CATEGORIES.filter((c) => docs[c]).length;
  const coreMissing = useMemo(() => {
    const core: [string, string][] = [
      ['First name', form.firstName], ['Surname', form.surname], ['Date of birth', form.dob],
      ['Nationality', form.nationality], ['Telephone', form.telephone],
    ];
    return core.filter(([, v]) => !v.trim()).map(([n]) => n);
  }, [form]);

  const title = `New Worker Profile (${savedAt ? 'draft' : 'unsaved'})`;

  const save = (): boolean => {
    if (!form.firstName.trim() || !form.surname.trim()) {
      setError('First name and surname are required to save.');
      setStep(0);
      return false;
    }
    setError(null);
    if (!form.internalId) set('internalId', `W-${String(Date.now()).slice(-5)}`);
    setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    return true;
  };

  const saveAndContinue = () => { if (save()) setStep((s) => Math.min(s + 1, STEPS.length - 1)); };
  const goBack = () => setStep((s) => Math.max(s - 1, 0));
  const submit = () => { if (save()) { onSaved?.(form, 'Pending Review'); handleClose(); } };
  const draft = () => { if (save()) onSaved?.(form, 'Draft'); };

  const dropFiles = (files: FileList | null) => {
    if (!files) return;
    const free = DOC_CATEGORIES.filter((c) => !docs[c]);
    const next = { ...docs };
    Array.from(files).forEach((f, i) => { if (free[i]) next[free[i]] = f; });
    setDocs(next);
  };

  /* ----- step bodies ----- */

  const bodies: ReactNode[] = [
    <div className="aw-stack" key="id">
      <Grid2>
        <Field label="First Name" required><TextField {...text('firstName')} /></Field>
        <Field label="Surname" required><TextField {...text('surname')} /></Field>
        <Field label="Internal ID">
          <TextField value={form.internalId} fullWidth size="small" className="aw-input"
            slotProps={{ input: { readOnly: true } }}
            placeholder="Assigned automatically on first save" />
        </Field>
        <Field label="Date of Birth"><TextField {...date('dob')} /></Field>
        <Field label="Nationality"><TextField {...text('nationality')} placeholder="e.g. Vietnam" /></Field>
        <Field label="Photograph">
          <FileInput file={form.photo} accept="image/*" onChange={(f) => set('photo', f)} />
        </Field>
      </Grid2>
      {note('A draft may be created with just a first name and surname — the system assigns an ID immediately on Save Draft. Everything else can be completed later.')}
    </div>,

    <div className="aw-stack" key="contact">
      <Grid2>
        <Field label="Telephone"><TextField {...text('telephone')} /></Field>
        <Field label="Email"><TextField {...text('email')} type="email" /></Field>
      </Grid2>
      <Field label="Address"><TextField {...text('address')} /></Field>
      <Grid2>
        <Field label="Emergency Contact Name"><TextField {...text('emergencyName')} /></Field>
        <Field label="Emergency Contact Phone"><TextField {...text('emergencyPhone')} /></Field>
      </Grid2>
    </div>,

    <div className="aw-stack" key="prep">
      <Grid2>
        <Field label="Responsible Coordinator" required>
          <TextField select {...text('coordinator')}>
            {COORDINATORS.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </TextField>
        </Field>
        <Field label="Planned Arrival Date"><TextField {...date('arrivalDate')} /></Field>
        <Field label="Planned Work Start"><TextField {...date('workStart')} /></Field>
        <Field label="Intended Project (optional)">
          <TextField select {...text('intendedProject')} slotProps={{ select: { displayEmpty: true, MenuProps: MENU_PROPS } }}>
            <MenuItem value="">— none yet —</MenuItem>
            {PROJECTS.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
        </Field>
        <Field label="Coordinator interest?">
          <TextField select {...text('coordinatorInterest')}>
            <MenuItem value="No">No</MenuItem>
            <MenuItem value="Yes">Yes</MenuItem>
          </TextField>
        </Field>
      </Grid2>
      {note('Selecting an intended project here does not create an assignment — it’s informational until you complete Step 5.')}
    </div>,

    <div className="aw-stack" key="emp">
      <Grid2>
        <Field label="Employment Relationship">
          <TextField select {...text('employmentRelationship')}>
            {EMPLOYMENT.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
          </TextField>
        </Field>
        <Field label="Employment Start Date"><TextField {...date('employmentStart')} /></Field>
        <Field label="Registration Effective From"><TextField {...date('spEffectiveFrom')} /></Field>
      </Grid2>
      <Field label="Supporting Evidence">
        <FileInput file={form.spEvidence} onChange={(f) => set('spEvidence', f)} />
      </Field>
      <FormControlLabel
        className="aw-check"
        control={<Checkbox size="small" checked={form.spVerified} onChange={(e) => set('spVerified', e.target.checked)} />}
        label="I confirm this registration evidence has been reviewed (verification — authorised users only)"
      />
      {note('There is no separate status picker — the badge is derived here from whether evidence exists, whether it’s verified, and the effective date, exactly as it will be in the worker profile. An assignment cannot be activated without verified SP registration effective on the planned start date. This is enforced on save, not just in the UI.')}
    </div>,

    <div className="aw-stack" key="assign">
      <Grid2>
        <Field label="Project">
          <TextField select {...text('project')} slotProps={{ select: { displayEmpty: true, MenuProps: MENU_PROPS } }}>
            <MenuItem value="">— not yet —</MenuItem>
            {PROJECTS.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
        </Field>
        <Field label="Role"><TextField {...text('role')} placeholder="e.g. Production Operator" /></Field>
        <Field label="Assignment Start Date"><TextField {...date('assignmentStart')} /></Field>
      </Grid2>
      {!(form.spVerified && form.spEvidence) && (
        <Alert severity="warning" icon={<InfoDot />} className="aw-alert">
          SP registration is not yet verified — this assignment will save as <b>Planned/Blocked</b> and remain inactive until verified.
        </Alert>
      )}
    </div>,

    <div className="aw-stack" key="acc">
      <Grid2>
        <Field label="Facility">
          <TextField select {...text('facility')} slotProps={{ select: { displayEmpty: true, MenuProps: MENU_PROPS } }}>
            <MenuItem value="">— not accommodated —</MenuItem>
            {FACILITIES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
        </Field>
        <Field label="Stay Start (planned)"><TextField {...date('stayStart')} /></Field>
        <Field label="Planned Departure"><TextField {...date('plannedDeparture')} /></Field>
      </Grid2>
      {note('A planned stay is information only — it does not reduce available bed capacity until actual check-in is recorded.')}
    </div>,

    <div className="aw-stack" key="docs">
      <p className="aw-lead">
        Upload what you have now — this checklist can be completed progressively. Missing items are tracked, not blocking.
      </p>
      <div
        className="aw-drop"
        role="button"
        tabIndex={0}
        onClick={() => dropRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && dropRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); dropFiles(e.dataTransfer.files); }}
      >
        <CloudUploadOutlinedIcon fontSize="small" />
        <div>Drag files here or click to upload — PDF, JPG, PNG. Assign a category to each file.</div>
        <input ref={dropRef} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png"
          onChange={(e) => { dropFiles(e.target.files); e.target.value = ''; }} />
      </div>
      <input ref={addRef} type="file" hidden accept=".pdf,.jpg,.jpeg,.png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setDocs((d) => ({ ...d, [addTarget.current]: f }));
          e.target.value = '';
        }} />
      <Table size="small" className="aw-table">
        <TableHead>
          <TableRow>
            {['CATEGORY', 'FILE(S)', 'STATUS', ''].map((h, i) => (
              <TableCell key={`${h}-${i}`} className="aw-th">{h}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {DOC_CATEGORIES.map((c) => {
            const f = docs[c];
            return (
              <TableRow key={c}>
                <TableCell className="aw-td aw-td-strong">{c}</TableCell>
                <TableCell className="aw-td aw-td-muted">{f ? f.name : '— not uploaded'}</TableCell>
                <TableCell className="aw-td">
                  <Chip size="small" label={f ? 'Uploaded' : 'Missing'}
                    icon={<span className="aw-dot" />}
                    className={`aw-chip ${f ? 'ok' : 'bad'}`} />
                </TableCell>
                <TableCell align="right" className="aw-td">
                  <Button size="small" className="aw-link-btn"
                    onClick={() => { addTarget.current = c; addRef.current?.click(); }}>
                    {f ? 'Replace' : 'Add'}
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>,

    <div key="sum" className="aw-summary">
      <div className="aw-summary-title">
        Profile Summary — {form.firstName || form.surname ? `${form.firstName} ${form.surname}`.trim() : '(no name)'}{' '}
        {savedAt ? `(${form.internalId})` : '(not yet saved)'}
      </div>
      <div className="aw-summary-grid">
        <span className="aw-muted">Completeness</span>
        <span>{uploaded} of {DOC_CATEGORIES.length} document items uploaded, {5 - coreMissing.length}/5 core fields complete</span>
        <span className="aw-muted">Coordinator</span><span>{form.coordinator}</span>
        <span className="aw-muted">Project</span><span>{form.project || form.intendedProject || 'None selected'}</span>
        <span className="aw-muted">SP Status</span>
        <span>
          {(() => { const b = spBadge(form); return (
            <Chip size="small" label={b.text} icon={<span className="aw-dot" />} className={`aw-chip ${b.tone}`} />
          ); })()}
        </span>
        <span className="aw-muted">Accommodation</span><span>{form.facility || 'Not yet assigned'}</span>
      </div>
      <div className="aw-stack aw-stack-tight">
        {coreMissing.length > 0 && (
          <Alert severity="warning" icon={<InfoDot />} className="aw-alert">
            Missing: {coreMissing.join(', ')}
          </Alert>
        )}
        {uploaded < DOC_CATEGORIES.length && (
          <Alert severity="warning" icon={<InfoDot />} className="aw-alert">
            {DOC_CATEGORIES.length - uploaded} document item(s) still not uploaded
          </Alert>
        )}
        <Alert severity="info" icon={<InfoDot />} className="aw-alert aw-alert-info">
          This profile will save as <b>{coreMissing.length || uploaded < DOC_CATEGORIES.length ? 'Pending Review' : 'Complete'}</b>.
        </Alert>
        <Field label="Notes for reviewer">
          <TextField {...text('notes')} multiline minRows={2} />
        </Field>
      </div>
    </div>,
  ];

  const last = step === STEPS.length - 1;

  return (
    <>
      <style>{css}</style>
      <Dialog open={isOpen} onClose={handleClose} fullWidth maxWidth={false}
        slotProps={{
          // data-aw-mode is the ONLY hook the dark styles use (cast avoids the excess-property check on data-*)
          paper: { className: 'aw-paper', ...({ 'data-aw-mode': mode } as object) },
          // blurred + lightly tinted page behind the dialog
          backdrop: { className: 'aw-backdrop' },
        }}>
        <DialogTitle className="aw-title">
          <span className="aw-title-text">{title}</span>
          <IconButton
  onClick={onClose}
  aria-label="Close"
  disableRipple
  sx={{
    width: 34,
    height: 34,
    borderRadius: '8px',
    color: 'var(--text, #1c1c1a)',
    backgroundColor: 'transparent',
    transition: 'background-color .15s',
    '&:hover': { backgroundColor: 'rgba(0,0,0,.06)' },
    'html[data-theme="dark"] &': {
      color: '#edf2ee',
      backgroundColor: 'rgba(255,255,255,.08)',
      '&:hover': { backgroundColor: 'rgba(255,255,255,.14)' },
    },
  }}
>
  <CloseIcon fontSize="small" />
</IconButton>
        </DialogTitle>

        <StepTabs active={step} onSelect={setStep} />

        <DialogContent className="aw-content">
          {error && <Alert severity="error" className="aw-error">{error}</Alert>}
          {bodies[step]}
        </DialogContent>

        <DialogActions className="aw-actions">
          <div className="aw-saved">
            <AccessTimeIcon fontSize="small" />
            <span>{savedAt ? `Saved at ${savedAt}` : 'Not saved yet'}</span>
          </div>
          <div className="aw-actions-right">
            {step > 0 && (
              <Button onClick={goBack} className="aw-btn aw-btn-back">Back</Button>
            )}
            <Button variant="outlined" onClick={draft} className="aw-btn aw-btn-outline">
              Save Draft
            </Button>
            {last ? (
              <Button variant="contained" startIcon={<SendIcon fontSize="small" />} onClick={submit}
                className="aw-btn aw-btn-primary">
                Submit for Review
              </Button>
            ) : (
              <Button variant="contained" onClick={saveAndContinue} className="aw-btn aw-btn-primary">
                Save &amp; Continue
              </Button>
            )}
          </div>
        </DialogActions>
      </Dialog>
    </>
  );
}

/* ---------- step tabs: no scroll bar, left / right arrow buttons ---------- */

function StepTabs({ active, onSelect }: { active: number; onSelect: (i: number) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  // keep the active step in view
  useEffect(() => {
    const tab = trackRef.current?.children[active] as HTMLElement | undefined;
    tab?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [active]);

  const nudge = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.6, behavior: 'smooth' });
  };

  return (
    <div className="aw-tabs">
      <IconButton aria-label="Previous steps" disabled={!canLeft} onClick={() => nudge(-1)} className="aw-arrow">
        <ChevronLeftIcon sx={{ fontSize: 18 }} />
      </IconButton>

      <div ref={trackRef} className="aw-track">
        {STEPS.map((s, i) => {
          // one state per tab, derived from the active index — never assigned by hand
          const status = i === active ? 'active' : i < active ? 'done' : 'upcoming';
          return (
            <Chip
              key={s.label}
              icon={s.icon}
              label={s.label}
              onClick={() => onSelect(i)}
              className="aw-step"
              data-status={status}
              aria-current={status === 'active' ? 'step' : undefined}
            />
          );
        })}
      </div>

      <IconButton aria-label="Next steps" disabled={!canRight} onClick={() => nudge(1)} className="aw-arrow">
        <ChevronRightIcon sx={{ fontSize: 18 }} />
      </IconButton>
    </div>
  );
}

function InfoDot() {
  return <span className="aw-info-dot">i</span>;
}

/* ---------- Styles ----------
 * Structure:
 *  1. LIGHT tokens  — the original light values, defined on the dialog (default).
 *  2. DARK tokens   — only variables are overridden, and only when the dialog has
 *                     data-aw-mode="dark". No other dark selectors exist.
 *  3. Rules         — written once, read colours from the tokens. They never mention a theme.
 * So light and dark cannot leak into each other: a rule has exactly one definition.
 */
const css = `
/* dialog + backdrop */
.MuiBackdrop-root.aw-backdrop{background-color:rgba(15,23,20,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.MuiPaper-root.aw-paper{width:840px !important;max-width:calc(100vw - 32px) !important;max-height:86vh;border-radius:14px}

/* ===== 1. LIGHT tokens (default) ===== */
.MuiPaper-root.aw-paper{
  --aw-green:#14632c; --aw-green-dark:#0f4f23; --aw-green-soft:#c8ebcf; --aw-line:#2e7d32;

  /* step chips */
  --st-up-bg:#f0f1f1;   --st-up-fg:#444;      --st-up-hover:#e6e7e7;
  --st-done-bg:#c8ebcf; --st-done-fg:#1b4d27; --st-done-hover:#b5e2be;
  --st-act-bg:#14632c;  --st-act-fg:#fff;
  --st-icon-up:none; --st-icon-done:none; --st-icon-act:brightness(0) invert(1);

  /* arrows */
  --aw-arrow-bg:#fff; --aw-arrow-border:#d9dde3; --aw-arrow-fg:#14632c; --aw-arrow-hover:#f1f7f2;
  --aw-arrow-dis-bg:#f9fafb; --aw-arrow-dis-fg:#c3c8d0;

  /* text + surfaces */
  --aw-label:#3c3c3c; --aw-note:#6b6b6b; --aw-lead:#555; --aw-muted:#666; --aw-saved:#555;
  --aw-field-bg:#fff; --aw-file-border:#c4c4c4;
  --aw-divider:#e6e6e6; --aw-summary-border:#e3e3e3; --aw-th:#444;
  --aw-drop-hover:#f3faf4;

  /* alerts */
  --aw-warn-bg:#ffe0b2; --aw-warn-fg:#7a4a00;
  --aw-info-bg:#dbe8fb; --aw-info-fg:#1a4fa0;

  /* status chips */
  --aw-ok-bg:#e6f4ea;  --aw-ok-fg:#14632c;
  --aw-warnchip-bg:#fff3e0; --aw-warnchip-fg:#b26a00;
  --aw-bad-bg:#fdeaea; --aw-bad-fg:#c62828;

  /* footer buttons */
  --aw-primary-bg:#14632c; --aw-primary-hover:#0f4f23; --aw-primary-fg:#fff; --aw-primary-weight:400;
  --aw-outline-fg:#222; --aw-outline-border:#d5d5d5; --aw-outline-bg:transparent;
  --aw-back-fg:#14632c;
  --aw-link-fg:#14632c;
}

/* ===== 2. DARK tokens (only when the dialog is in dark mode) ===== */
.MuiPaper-root.aw-paper[data-aw-mode="dark"]{
  border:1px solid #26342b;
  --aw-green:#7fdc96; --aw-green-dark:#6bcf85; --aw-line:#7fdc96;

  --st-up-bg:#19271f;   --st-up-fg:#e6e6e6; --st-up-hover:#243530;
  --st-done-bg:#075b24; --st-done-fg:#fff;  --st-done-hover:#0a6d2b;
  --st-act-bg:#7fdc96;  --st-act-fg:#0b2a14;
  --st-icon-up:brightness(0) invert(1);
  --st-icon-done:brightness(0) invert(1);
  --st-icon-act:brightness(0);

  --aw-arrow-bg:transparent; --aw-arrow-border:#3a4540; --aw-arrow-fg:#e6e6e6; --aw-arrow-hover:#1f2b27;
  --aw-arrow-dis-bg:transparent; --aw-arrow-dis-fg:#5a6560;

  --aw-label:#d5dbd8; --aw-note:#9aa5a0; --aw-lead:#b4bdb8; --aw-muted:#9aa5a0; --aw-saved:#b4bdb8;
  --aw-field-bg:transparent; --aw-file-border:#3a4540;
  --aw-divider:#2a3530; --aw-summary-border:#2a3530; --aw-th:#b4bdb8;
  --aw-drop-hover:#14231b;

  --aw-warn-bg:#3a2a10; --aw-warn-fg:#ffcc80;
  --aw-info-bg:#14283f; --aw-info-fg:#90b8f0;

  --aw-ok-bg:#123a1f;  --aw-ok-fg:#7fdc96;
  --aw-warnchip-bg:#3a2a10; --aw-warnchip-fg:#ffb74d;
  --aw-bad-bg:#3d1a1a; --aw-bad-fg:#ef9a9a;

  --aw-primary-bg:#7fdc96; --aw-primary-hover:#6bcf85; --aw-primary-fg:#0b2a14; --aw-primary-weight:600;
  --aw-outline-fg:#fff; --aw-outline-border:#3a4540; --aw-outline-bg:transparent;
  --aw-back-fg:#7fdc96;
  --aw-link-fg:#7fdc96;
}

/* ===== 3. RULES (theme-agnostic: they only read tokens) ===== */

/* title */
.aw-paper .aw-title{display:flex;align-items:center;justify-content:space-between;padding:24px 28px 12px}
.aw-paper .aw-title-text{font-size:16px;font-weight:600;line-height:1.3}

/* step tabs */
.aw-paper .aw-tabs{display:flex;align-items:center;gap:6px;padding:0 24px 10px;flex:none}
.aw-paper .aw-track{display:flex;gap:8px;flex:1;min-width:0;overflow-x:auto;overflow-y:hidden}

.aw-paper .aw-step{
  flex:none;height:30px;border-radius:17px;font-size:13px;font-weight:400;
  transition:background-color .2s ease,color .2s ease;
}
.aw-paper .aw-step .MuiChip-icon{color:inherit;margin:0 0 0 14px;transition:filter .2s ease}
.aw-paper .aw-step .MuiChip-label{padding:0 10px}

.aw-paper .aw-step[data-status="upcoming"]{background:var(--st-up-bg);color:var(--st-up-fg)}
.aw-paper .aw-step[data-status="upcoming"]:hover{background:var(--st-up-hover)}
.aw-paper .aw-step[data-status="upcoming"] .MuiChip-icon{filter:var(--st-icon-up)}

.aw-paper .aw-step[data-status="done"]{background:var(--st-done-bg);color:var(--st-done-fg)}
.aw-paper .aw-step[data-status="done"]:hover{background:var(--st-done-hover)}
.aw-paper .aw-step[data-status="done"] .MuiChip-icon{filter:var(--st-icon-done)}

.aw-paper .aw-step[data-status="active"]{background:var(--st-act-bg);color:var(--st-act-fg);font-weight:600}
.aw-paper .aw-step[data-status="active"]:hover{background:var(--st-act-bg)}
.aw-paper .aw-step[data-status="active"] .MuiChip-icon{filter:var(--st-icon-act)}

/* arrows */
.aw-paper .aw-arrow{flex:none;width:28px;height:28px;border:1px solid var(--aw-arrow-border);color:var(--aw-arrow-fg);background:var(--aw-arrow-bg)}
.aw-paper .aw-arrow:hover{background:var(--aw-arrow-hover)}
.aw-paper .aw-arrow.Mui-disabled{color:var(--aw-arrow-dis-fg);background:var(--aw-arrow-dis-bg)}

/* body */
.aw-paper .aw-content{padding:6px 28px 22px}
.aw-paper .aw-error{margin-bottom:10px;font-size:13px}
.aw-stack{display:flex;flex-direction:column;gap:18px}
.aw-stack.aw-stack-tight{gap:6px;margin-top:12px}
.aw-grid2{display:grid;grid-template-columns:1fr 1fr;column-gap:14px;row-gap:12px}
@media (max-width:600px){.aw-grid2{grid-template-columns:1fr}}

.aw-paper .aw-label{font-size:13px;color:var(--aw-label);margin-bottom:6px}
.aw-paper .aw-note{margin:0;color:var(--aw-note);font-size:12px;line-height:1.55}
.aw-paper .aw-lead{margin:0;color:var(--aw-lead);font-size:13px}
.aw-paper .aw-muted{color:var(--aw-muted)}

/* inputs */
.aw-paper .aw-input .MuiOutlinedInput-root{border-radius:8px;background:var(--aw-field-bg)}
.aw-paper .aw-input .MuiOutlinedInput-root:not(.MuiInputBase-multiline) .MuiInputBase-input{font-size:13px;padding:10px 10px}
.aw-paper .aw-input .MuiInputBase-multiline{padding:10px 12px}
.aw-paper .aw-input .MuiInputBase-multiline .MuiInputBase-input{font-size:13px}
.aw-menu .MuiMenuItem-root{font-size:13px}

.aw-paper .aw-file{display:flex;flex-direction:column;justify-content:center;min-height:40px;padding:6px 12px;border:1px solid var(--aw-file-border);border-radius:8px;background:var(--aw-field-bg);font-size:13px}
.aw-paper .aw-file-name{display:block;margin-top:4px;font-size:12px}

.aw-paper .aw-check .MuiFormControlLabel-label{font-size:13px}
.aw-paper .aw-check .MuiCheckbox-root.Mui-checked{color:var(--aw-green)}

/* alerts */
.aw-paper .aw-alert{background:var(--aw-warn-bg);color:var(--aw-warn-fg);border-radius:8px;font-size:13px;padding:2px 16px}
.aw-paper .aw-alert .MuiAlert-icon{color:inherit}
.aw-paper .aw-alert.aw-alert-info{background:var(--aw-info-bg);color:var(--aw-info-fg)}
.aw-info-dot{width:16px;height:16px;border-radius:50%;border:1.5px solid currentColor;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}

/* documents step */
.aw-paper .aw-drop{border:2px dashed var(--aw-line);border-radius:10px;color:var(--aw-green);text-align:center;padding:16px;font-size:13px;cursor:pointer}
.aw-paper .aw-drop:hover,.aw-paper .aw-drop:focus-visible{background:var(--aw-drop-hover);outline:none}
.aw-paper .aw-th{font-size:11px;font-weight:600;color:var(--aw-th);border-bottom:1px solid var(--aw-divider);padding:6px 16px}
.aw-paper .aw-td{font-size:13px;padding:6px 16px}
.aw-paper .aw-td-strong{font-weight:600}
.aw-paper .aw-td-muted{color:var(--aw-muted)}
.aw-paper .aw-link-btn{color:var(--aw-link-fg);font-size:13px;text-transform:none;min-width:0}

/* status chips (documents table + summary) */
.aw-paper .aw-chip{height:22px;font-size:12px;font-weight:500}
.aw-paper .aw-chip .MuiChip-icon{color:inherit;margin:0 -6px 0 8px}
.aw-dot{display:block;width:6px;height:6px;border-radius:50%;background:currentColor}
.aw-paper .aw-chip.ok{background:var(--aw-ok-bg);color:var(--aw-ok-fg)}
.aw-paper .aw-chip.warn{background:var(--aw-warnchip-bg);color:var(--aw-warnchip-fg)}
.aw-paper .aw-chip.bad{background:var(--aw-bad-bg);color:var(--aw-bad-fg)}

/* summary step */
.aw-paper .aw-summary{border:1px solid var(--aw-summary-border);border-radius:10px;padding:14px}
.aw-summary-title{font-weight:600;font-size:15px;margin-bottom:8px}
.aw-summary-grid{display:grid;grid-template-columns:140px 1fr;row-gap:7px;font-size:13px;align-items:center}

/* footer */
.aw-paper .aw-actions{padding:16px 28px;border-top:1px solid var(--aw-divider);justify-content:space-between}
.aw-paper .aw-saved{display:flex;align-items:center;gap:6px;color:var(--aw-saved);font-size:13px}
.aw-actions-right{display:flex;align-items:center;gap:8px}
.aw-paper .aw-btn{font-size:13px;text-transform:none;border-radius:8px;padding:4px 16px;min-height:34px;min-width:0;line-height:1.4}
.aw-paper .aw-btn-back{color:var(--aw-back-fg);font-weight:500}
.aw-paper .aw-btn-outline{color:var(--aw-outline-fg);border-color:var(--aw-outline-border);background:var(--aw-outline-bg)}
.aw-paper .aw-btn-primary{background:var(--aw-primary-bg);color:var(--aw-primary-fg);font-weight:var(--aw-primary-weight)}
.aw-paper .aw-btn-primary:hover{background:var(--aw-primary-hover)}

/* force the native scrollbars off (beats global scrollbar styles); content still scrolls */
.MuiPaper-root.aw-paper,
.aw-paper .aw-content,
.aw-paper .aw-track{scrollbar-width:none !important;-ms-overflow-style:none !important}
.MuiPaper-root.aw-paper::-webkit-scrollbar,
.aw-paper .aw-content::-webkit-scrollbar,
.aw-paper .aw-track::-webkit-scrollbar{display:none !important;width:0 !important;height:0 !important}
.your-close-class{
  display:grid;place-items:center;
  width:34px;height:34px;border-radius:8px;
  background:transparent;border:0;cursor:pointer;
  transition:background .15s,color .15s;
}
.your-close-class:hover{background:rgba(0,0,0,.06)}
html[data-theme="dark"] .your-close-class{
  background:rgba(255,255,255,.08)!important;
  color:var(--text,#edf2ee);
}
html[data-theme="dark"] .your-close-class:hover{
  background:rgba(255,255,255,.14)!important;
}
  
`;
