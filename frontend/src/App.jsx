import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, AtSign, BriefcaseBusiness, Check, CheckCircle2,
  ChevronDown, CircleHelp, Clipboard, CloudUpload, FileText, Fingerprint,
  LayoutDashboard, LoaderCircle, LogOut, Mail, Menu, Plus, RefreshCw,
  ShieldCheck, Sparkles, Trash2, UserRound, WandSparkles, X, Zap
} from "lucide-react";

const API = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

function readTokens() {
  try { return JSON.parse(localStorage.getItem("outreach_tokens") || "null"); }
  catch { return null; }
}
function saveTokens(tokens) { localStorage.setItem("outreach_tokens", JSON.stringify(tokens)); }
function clearTokens() { localStorage.removeItem("outreach_tokens"); }

function draftStorageKey(email) {
  return email ? `outreach_last_generated_draft:${email.trim().toLowerCase()}` : null;
}

async function api(path, options = {}, retry = true) {
  const tokens = readTokens();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && options.body) headers.set("Content-Type", "application/json");
  if (tokens?.access) headers.set("Authorization", `Bearer ${tokens.access}`);
  let response = await fetch(`${API}${path}`, { ...options, headers });
  if (response.status === 401 && retry && tokens?.refresh && !path.includes("/auth/refresh/")) {
    const refreshResponse = await fetch(`${API}/auth/refresh/`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: tokens.refresh })
    });
    if (refreshResponse.ok) {
      const fresh = await refreshResponse.json();
      saveTokens({ access: fresh.access, refresh: fresh.refresh || tokens.refresh });
      return api(path, options, false);
    }
    clearTokens();
    window.dispatchEvent(new Event("outreach:unauthorized"));
  }
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { detail: raw }; }
  if (!response.ok) {
    const message = data.detail || Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`).join(" · ") || "Something went wrong.";
    throw new Error(message);
  }
  return data;
}

function Brand({ compact = false }) {
  return <div className="brand"><div className="brand-mark"><WandSparkles size={19}/></div>{!compact && <span>outreach<span className="brand-accent">.ai</span></span>}</div>;
}
function Field({ label, icon: Icon, ...props }) {
  return <label className="field"><span className="field-label">{label}</span><span className="field-control">{Icon && <Icon size={17}/>}<input {...props}/></span></label>;
}
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", password2: "", first_name: "", last_name: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (key) => (e) => setForm(v => ({ ...v, [key]: e.target.value }));
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (mode === "register") {
        await api("/auth/register/", { method: "POST", body: JSON.stringify(form) });
      }
      const tokens = await api("/auth/login/", { method: "POST", body: JSON.stringify({ email: form.email, password: form.password }) }, false);
      saveTokens(tokens); onAuth();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell">
    <div className="auth-glow glow-one"/><div className="auth-glow glow-two"/>
    <div className="auth-top"><Brand/><span className="secure-note"><ShieldCheck size={15}/> Private by design</span></div>
    <section className="auth-layout">
      <div className="auth-copy">
        <div className="eyebrow"><span className="pulse-dot"/> YOUR NEXT OPPORTUNITY STARTS HERE</div>
        <h1>Make your next<br/>move <span className="gradient-text">meaningful.</span></h1>
        <p>Turn your experience into thoughtful outreach. One tailored message at a time, powered by your resume and the role you want.</p>
        <div className="auth-proof"><div className="proof-icon"><Sparkles size={18}/></div><div><strong>Personalized, not generic.</strong><span>AI drafts grounded in your actual experience.</span></div></div>
        <div className="auth-proof"><div className="proof-icon"><Fingerprint size={18}/></div><div><strong>You stay in control.</strong><span>Review, edit and copy every draft. Nothing is sent.</span></div></div>
        <div className="orbit orbit-a"/><div className="orbit orbit-b"/>
      </div>
      <form className="auth-card glass-card" onSubmit={submit}>
        <div className="auth-card-head"><div className="mini-icon"><Zap size={18}/></div><span className="muted-kicker">WELCOME TO OUTREACH.AI</span></div>
        <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
        <p className="subtle">{mode === "login" ? "Pick up where your next opportunity begins." : "A better way to introduce yourself starts here."}</p>
        {mode === "register" && <div className="two-fields"><Field label="First name" placeholder="Anupam" value={form.first_name} onChange={update("first_name")} required/><Field label="Last name" placeholder="Yadav" value={form.last_name} onChange={update("last_name")} required/></div>}
        <Field label="Email address" icon={AtSign} type="email" placeholder="you@example.com" value={form.email} onChange={update("email")} required/>
        <Field label="Password" icon={Fingerprint} type="password" placeholder="Enter your password" value={form.password} onChange={update("password")} required/>
        {mode === "register" && <Field label="Confirm password" icon={Fingerprint} type="password" placeholder="Repeat your password" value={form.password2} onChange={update("password2")} required/>}
        {error && <div className="alert error"><CircleHelp size={16}/>{error}</div>}
        <button className="btn btn-primary full-btn" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17}/> : <>{mode === "login" ? "Sign in" : "Create account"} <ArrowRight size={17}/></>}</button>
        <div className="auth-switch">{mode === "login" ? "New to Outreach AI?" : "Already have an account?"} <button type="button" onClick={() => {setMode(mode === "login" ? "register" : "login"); setError("");}}>{mode === "login" ? "Create account" : "Sign in"}</button></div>
        <div className="auth-foot"><ShieldCheck size={14}/> Your resume stays associated with your account.</div>
      </form>
    </section>
    <div className="auth-bottom"><span>© 2026 Outreach AI</span><span>Thoughtful outreach. Real you.</span></div>
  </main>;
}

function App() {
  const [tokens, setTokenState] = useState(readTokens);
  const [user, setUser] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [activeTab, setActiveTab] = useState("compose");
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [editedEmail, setEditedEmail] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [copied, setCopied] = useState(false);

  // Restore the latest generated draft for this account after a page refresh.
  useEffect(() => {
    const key = draftStorageKey(user?.email);
    if (!key) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (!saved?.result) return;
      setResult(saved.result);
      setEditedEmail(saved.editedEmail || saved.result.email || null);
      setJobDescription(saved.jobDescription || "");
      setRecipientEmail(saved.recipientEmail || "");
    } catch {
      localStorage.removeItem(key);
    }
  }, [user?.email]);

  // Persist the generated profile and the user's edited email draft.
  useEffect(() => {
    const key = draftStorageKey(user?.email);
    if (!key || !result) return;
    try {
      localStorage.setItem(key, JSON.stringify({
        result,
        editedEmail: editedEmail || result.email || null,
        jobDescription,
        recipientEmail,
        savedAt: new Date().toISOString()
      }));
    } catch (storageError) {
      console.error("Unable to persist the generated outreach draft:", storageError);
    }
  }, [user?.email, result, editedEmail, jobDescription, recipientEmail]);

  useEffect(() => {
    const handler = () => { clearTokens(); setTokenState(null); setUser(null); };
    window.addEventListener("outreach:unauthorized", handler);
    return () => window.removeEventListener("outreach:unauthorized", handler);
  }, []);

  async function loadWorkspace() {
    setPageLoading(true); setError("");
    try {
      const [profile, list] = await Promise.all([api("/auth/me/"), api("/resumes/")]);
      setUser(profile); setResumes(list);
      setSelectedId(current => current && list.some(r => String(r.id) === String(current)) ? current : String(list.find(r => r.is_default)?.id || list[0]?.id || ""));
    } catch (err) { setError(err.message); }
    finally { setPageLoading(false); }
  }
  useEffect(() => { if (tokens?.access) loadWorkspace(); else setPageLoading(false); }, [tokens?.access]);

  async function uploadResume(file) {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx"].includes(extension)) { setError("Please upload a PDF or Word document (.docx). Legacy .doc files are not supported."); return; }
    const title = file.name.replace(/\.(pdf|docx)$/i, "");
    const data = new FormData(); data.append("title", title); data.append("file", file);
    setUploading(true); setError(""); setNotice("");
    try {
      const created = await api("/resumes/", { method: "POST", body: data });
      await loadWorkspace(); setSelectedId(String(created.id)); setNotice("Resume uploaded and ready to use.");
    } catch (err) { setError(err.message); }
    finally { setUploading(false); }
  }
  async function deleteResume(id) {
    if (!window.confirm("Delete this saved resume? This cannot be undone.")) return;
    setError("");
    try { await api(`/resumes/${id}/`, { method: "DELETE" }); if (String(selectedId) === String(id)) { setResult(null); setEditedEmail(null); const key = draftStorageKey(user?.email); if (key) localStorage.removeItem(key); } await loadWorkspace(); setNotice("Resume deleted."); }
    catch (err) { setError(err.message); }
  }
  async function setDefault(id) {
    try { await api(`/resumes/${id}/set-default/`, { method: "POST", body: "{}" }); await loadWorkspace(); setNotice("Default resume updated."); }
    catch (err) { setError(err.message); }
  }
  async function generate() {
    if (!selectedId) { setError("Upload or select a resume first."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())) { setError("Enter a valid HR or recruiter email address."); return; }
    if (jobDescription.trim().length < 30) { setError("Add a job description with at least 30 characters."); return; }
    // A new generation request replaces the previous saved draft.
    const savedDraftKey = draftStorageKey(user?.email);
    if (savedDraftKey) localStorage.removeItem(savedDraftKey);
    setLoading(true); setError(""); setNotice(""); setResult(null); setEditedEmail(null);
    try {
      const data = await api(`/resumes/${selectedId}/generate-email/`, { method: "POST", body: JSON.stringify({ job_description: jobDescription.trim(), employer_email: recipientEmail.trim() }) });
      setResult(data); setEditedEmail(data.email); setActiveTab("compose"); setNotice("Your personalized email draft is ready.");
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  async function copyDraft() {
    if (!editedEmail) return;
    const text = [editedEmail.subject, "", editedEmail.greeting, editedEmail.email_body, editedEmail.closing, editedEmail.candidate_name].filter(Boolean).join("\n\n");
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setError("Clipboard access was blocked by your browser."); }
  }
  async function logout() {
    const current = readTokens();
    try { if (current?.refresh) await api("/auth/logout/", { method: "POST", body: JSON.stringify({ refresh: current.refresh }) }, false); } catch {}
    clearTokens(); setTokenState(null); setUser(null); setResumes([]); setResult(null);
  }

  const selectedResume = useMemo(() => resumes.find(r => String(r.id) === String(selectedId)), [resumes, selectedId]);
  if (!tokens?.access) return <AuthScreen onAuth={() => setTokenState(readTokens())}/>;
  if (pageLoading) return <div className="loading-screen"><div className="loading-brand"><Brand/><LoaderCircle className="spin" size={20}/></div><span>Preparing your workspace…</span></div>;

  const firstName = user?.first_name || user?.email?.split("@")[0] || "there";
  return <div className="app-shell">
    <div className="ambient ambient-left"/><div className="ambient ambient-right"/>
    <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><Brand/><button className="icon-btn mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">
        <button className={activeTab === "compose" ? "nav-item active" : "nav-item"} onClick={() => {setActiveTab("compose");setMobileNav(false);}}><LayoutDashboard size={18}/> Overview <span className="nav-pill">01</span></button>
        <button className={activeTab === "resumes" ? "nav-item active" : "nav-item"} onClick={() => {setActiveTab("resumes");setMobileNav(false);}}><FileText size={18}/> My resumes <span className="nav-count">{resumes.length}</span></button>
      </nav>
      <div className="sidebar-spacer"/>
      <div className="sidebar-tip glass-card"><div className="tip-icon"><Sparkles size={17}/></div><strong>Make it personal.</strong><p>The strongest outreach connects what you've done with what the team needs.</p></div>
      <div className="profile-row"><div className="avatar">{(user?.first_name?.[0] || user?.email?.[0] || "U").toUpperCase()}</div><div className="profile-meta"><strong>{user?.first_name ? `${user.first_name} ${user.last_name || ""}` : user?.email}</strong><span>{user?.email}</span></div><button className="icon-btn logout-btn" title="Sign out" onClick={logout}><LogOut size={17}/></button></div>
    </aside>
    {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="main-content">
      <header className="topbar"><div className="topbar-left"><button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)}><Menu size={20}/></button><div><div className="breadcrumb">Workspace <span>/</span> <b>{activeTab === "resumes" ? "My resumes" : "Overview"}</b></div><div className="topbar-date">Your next conversation starts here.</div></div></div><div className="topbar-actions"><div className="status-chip"><span className="pulse-dot"/> AI workspace ready</div><button className="icon-btn" title="Refresh workspace" onClick={loadWorkspace}><RefreshCw size={17}/></button></div></header>
      <section className="page-wrap">
        <div className="welcome-row"><div><div className="eyebrow"><span className="pulse-dot"/> YOUR CAREER, IN MOTION</div><h1>{activeTab === "resumes" ? "Your experience library." : <>Good to see you, {firstName}<span className="wave">✦</span></>}</h1><p>{activeTab === "resumes" ? "Keep your career story organized and ready for every opportunity." : "Let's turn the right opportunity into a great first impression."}</p></div><div className="welcome-decoration"><div className="deco-orb"><Sparkles size={27}/></div></div></div>
        {error && <div className="alert error page-alert"><CircleHelp size={17}/><span>{error}</span><button onClick={() => setError("")}><X size={16}/></button></div>}
        {notice && <div className="alert success page-alert"><CheckCircle2 size={17}/><span>{notice}</span><button onClick={() => setNotice("")}><X size={16}/></button></div>}
        {activeTab === "resumes" ? <ResumeLibrary resumes={resumes} selectedId={selectedId} setSelectedId={setSelectedId} uploadResume={uploadResume} uploading={uploading} deleteResume={deleteResume} setDefault={setDefault}/> :
        <div className="dashboard-grid">
          <div className="main-column">
            <section className="glass-card compose-card">
              <div className="section-heading"><div><div className="section-kicker">01 / START WITH YOUR STORY</div><h2>Build your outreach</h2><p>Choose the resume you want to put forward.</p></div><div className="step-icon"><FileText size={19}/></div></div>
              <div className="resume-select-wrap"><div className="input-label">SELECT A RESUME</div><div className="select-row"><div className="select-icon"><FileText size={19}/></div><select value={selectedId} onChange={e => setSelectedId(e.target.value)} disabled={!resumes.length}><option value="">{resumes.length ? "Choose a saved resume" : "No resumes uploaded yet"}</option>{resumes.map(r => <option key={r.id} value={r.id}>{r.title}{r.is_default ? " · Default" : ""}</option>)}</select><ChevronDown className="select-chevron" size={17}/></div>{selectedResume && <div className="selected-meta"><span><CheckCircle2 size={14}/> Selected</span><span>{selectedResume.file_name}</span><span>{selectedResume.is_default ? "Default resume" : "Saved resume"}</span></div>}</div>
              <div className="upload-inline"><div className="upload-symbol"><CloudUpload size={19}/></div><div><strong>Need to add a different resume?</strong><span>PDF or DOCX · Keep multiple versions for different roles.</span></div><label className="btn btn-secondary upload-btn">{uploading ? <LoaderCircle className="spin" size={15}/> : <Plus size={16}/>} Upload resume<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => {uploadResume(e.target.files?.[0]);e.target.value="";}} hidden disabled={uploading}/></label></div>
              <div className="section-divider"/>
              <div className="section-heading jd-heading"><div><div className="section-kicker">02 / THE OPPORTUNITY</div><h2>Paste the job description</h2><p>Give the AI the context it needs to make your message relevant.</p></div><div className="step-icon purple"><BriefcaseBusiness size={19}/></div></div>
              <label className="recipient-field"><span><Mail size={14}/> RECIPIENT EMAIL (HR / RECRUITER)</span><input type="email" value={recipientEmail} onChange={e => setRecipientEmail(e.target.value)} placeholder="hr@company.com" autoComplete="email" required/></label>
              <label className="textarea-wrap"><textarea value={jobDescription} onChange={e => setJobDescription(e.target.value)} placeholder={"Paste the role, responsibilities and requirements here…\n\nThe more context you share, the more specific your outreach can be."} maxLength={20000}/><span className="textarea-footer"><span><ShieldCheck size={13}/> Your job description is used only to generate this draft.</span><span>{jobDescription.length.toLocaleString()} / 20,000</span></span></label>
              <div className="generate-row"><div className="generate-note"><Sparkles size={16}/><span>Resume + role analysis <b>·</b> Personalized draft</span></div><button className="btn btn-primary generate-btn" onClick={generate} disabled={loading || !resumes.length || jobDescription.trim().length < 30 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())}>{loading ? <><LoaderCircle className="spin" size={17}/> Building your draft…</> : <><WandSparkles size={17}/> Generate outreach <ArrowRight size={16}/></>}</button></div>
            </section>
            {result && <ResultPanel result={result} email={editedEmail || result.email} setEmail={setEditedEmail} copyDraft={copyDraft} copied={copied}/>}
          </div>
          <aside className="right-column">
            <div className="glass-card insight-card"><div className="insight-top"><div className="insight-icon"><Zap size={18}/></div><span className="section-kicker">YOUR WORKSPACE</span></div><h3>A little context<br/>goes a long way.</h3><p>Outreach AI reads your resume, understands the role and finds the strongest overlap before drafting your introduction.</p><div className="insight-steps"><div className="insight-step"><span>1</span><div><b>Your experience</b><small>Resume details & strengths</small></div><Check size={15}/></div><div className="insight-step"><span>2</span><div><b>The opportunity</b><small>Skills & role requirements</small></div><Check size={15}/></div><div className="insight-step"><span>3</span><div><b>Your introduction</b><small>A draft you can make your own</small></div><Sparkles size={15}/></div></div></div>
            <div className="glass-card privacy-card"><div className="privacy-icon"><ShieldCheck size={18}/></div><div><strong>Always your call.</strong><p>We prepare the draft. You review it. No emails are ever sent automatically.</p></div></div>
            <div className="mini-stats"><div><span>Saved resumes</span><strong>{resumes.length.toString().padStart(2,"0")}</strong></div><div><span>Drafts generated</span><strong>{result ? "01" : "00"}</strong></div></div>
          </aside>
        </div>}
        <footer className="page-footer"><Brand compact/><span>Made for meaningful first impressions.</span><a href="https://github.com/Anupamyadav7428/ai-job-outreach-agent" target="_blank" rel="noreferrer">Project <ArrowUpRight size={13}/></a></footer>
      </section>
    </main>
  </div>;
}

function ResumeLibrary({ resumes, selectedId, setSelectedId, uploadResume, uploading, deleteResume, setDefault }) {
  return <section className="glass-card library-card"><div className="library-head"><div><div className="section-kicker">YOUR DOCUMENTS</div><h2>Resume library</h2><p>Choose a version for each role, or upload a new one.</p></div><label className="btn btn-primary upload-main">{uploading ? <LoaderCircle className="spin" size={16}/> : <Plus size={16}/>} Add resume<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden disabled={uploading} onChange={e => {uploadResume(e.target.files?.[0]);e.target.value="";}}/></label></div>
    {!resumes.length ? <div className="empty-state"><div className="empty-icon"><FileText size={27}/></div><h3>Your library is ready for its first resume.</h3><p>Upload a PDF or DOCX to start creating outreach tailored to your experience.</p><label className="btn btn-primary">{uploading ? "Uploading…" : "Upload your resume"}<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={e => {uploadResume(e.target.files?.[0]);e.target.value="";}}/></label></div> :
      <div className="resume-list">{resumes.map(r => <article className={String(selectedId) === String(r.id) ? "resume-item chosen" : "resume-item"} key={r.id}><div className="resume-file-icon"><FileText size={21}/></div><div className="resume-info"><div className="resume-title-row"><strong>{r.title}</strong>{r.is_default && <span className="default-tag"><Check size={12}/> DEFAULT</span>}</div><span>{r.file_name} <i>·</i> Added {new Date(r.uploaded_at).toLocaleDateString()}</span></div><div className="resume-actions"><button className={String(selectedId) === String(r.id) ? "btn btn-selected" : "btn btn-secondary"} onClick={() => setSelectedId(String(r.id))}>{String(selectedId) === String(r.id) ? <><Check size={14}/> Selected</> : "Select"}</button>{!r.is_default && <button className="icon-btn" title="Set as default" onClick={() => setDefault(r.id)}><CheckCircle2 size={17}/></button>}<button className="icon-btn danger-hover" title="Delete resume" onClick={() => deleteResume(r.id)}><Trash2 size={17}/></button></div></article>)}</div>}
    <div className="library-note"><ShieldCheck size={15}/> Your resumes are private and only visible to your account.</div>
  </section>;
}

function DetailList({ title, items, renderItem, inline = false }) {
  if (!Array.isArray(items) || !items.length) return null;
  return <section className={inline ? "candidate-section candidate-section-inline" : "candidate-section"}>
    <div className="candidate-section-head"><h3>{title}</h3><span>{items.length}</span></div>
    <div className={inline ? "candidate-chip-list" : "candidate-section-content"}>{items.map((item, index) => inline
      ? <span className="candidate-chip-item" key={index}>{renderItem(item, index)}</span>
      : <article className="candidate-detail-item" key={index}>{renderItem(item, index)}</article>)}</div>
  </section>;
}

function DetailValue({ label, value }) {
  if (value === null || value === undefined || value === "") return null;
  return <div className="candidate-detail-value"><span>{label}</span><strong>{String(value)}</strong></div>;
}

function renderExperienceItem(item) { return <><div className="candidate-item-heading"><div><h4>{item.role || "Role not specified"}</h4><p>{item.company || "Company not specified"}</p></div><span className="candidate-period">{item.duration || "Dates not specified"}</span></div>{item.responsibilities?.length > 0 && <><b className="candidate-subheading">Responsibilities</b><ul>{item.responsibilities.map((v,i)=><li key={i}>{v}</li>)}</ul></>}{item.achievements?.length > 0 && <><b className="candidate-subheading">Achievements</b><ul>{item.achievements.map((v,i)=><li key={i}>{v}</li>)}</ul></>}</>; }

function ResultPanel({ result, email, setEmail, copyDraft, copied }) {
  const job = result.job_description_profile || {};
  const resume = result.resume_profile || {};
  const contact = resume.contact || {};
  const update = (key) => e => setEmail(prev => ({ ...prev, [key]: e.target.value }));
  const contactLinks = [
    ["LinkedIn", contact.linkedin], ["GitHub", contact.github], ["Portfolio", contact.portfolio]
  ].filter(([, value]) => value);
  // Keep every employment entry together. Classification is metadata, not a reason
  // to move valid work experience into a separate "Other Experience" section.
  const experiences = Array.isArray(resume.experience) ? resume.experience : [];
  const hasContact = contact.name || contact.email || contact.phone || contactLinks.length;
  return <section className="glass-card result-card">
    <div className="result-head"><div><div className="section-kicker">03 / YOUR FIRST IMPRESSION</div><h2>Your outreach draft</h2><p>Review the complete candidate profile and generated message before copying.</p></div><span className="draft-badge"><span className="pulse-dot"/> DRAFT READY</span></div>

    <section className="candidate-profile">
      <div className="candidate-profile-title"><div><div className="section-kicker">CANDIDATE PROFILE</div><h2>{contact.name || email?.candidate_name || "Candidate details"}</h2><p>{resume.professional_summary || "No professional summary was detected in this resume."}</p></div></div>
      <div className="candidate-overview-grid">
        <div className="candidate-overview-card"><span className="analysis-label"><UserRound size={14}/> TOTAL EXPERIENCE</span><strong>{resume.total_experience_label || "Not available"}</strong><small>{resume.total_experience_months != null ? `${resume.total_experience_months} months combined from all listed work experience (overlapping dates counted once)` : "Could not calculate from explicit resume dates"}</small></div>
        <div className="candidate-overview-card"><span className="analysis-label"><BriefcaseBusiness size={14}/> TARGET ROLE</span><strong>{job.job_title || "Not detected"}</strong><small>{[job.company_name, job.location].filter(Boolean).join(" · ") || "Company and location not detected"}</small></div>
      </div>

      {hasContact && <section className="candidate-section"><div className="candidate-section-head"><h3>Contact information</h3></div><div className="candidate-contact-grid">
        <DetailValue label="Email" value={contact.email}/><DetailValue label="Phone" value={contact.phone}/>
        {contactLinks.map(([label, value]) => <div className="candidate-detail-value" key={label}><span>{label}</span><a href={value} target="_blank" rel="noreferrer">{value}</a></div>)}
      </div></section>}

      <DetailList title="Skills" items={resume.skills} inline renderItem={skill => <span className="skill-chip">{skill}</span>}/>
      <DetailList title="Experience" items={experiences} renderItem={renderExperienceItem}/>
      <DetailList title="Education" items={resume.education} renderItem={item => <><div className="candidate-item-heading"><div><h4>{[item.degree, item.field_of_study].filter(Boolean).join(" · ") || "Qualification not specified"}</h4><p>{item.institution || "Institution not specified"}</p></div><span className="candidate-period">{[item.start_year, item.end_year || item.graduation_year].filter(Boolean).join(" – ") || "Period not specified"}</span></div>{item.institution_address && <p className="candidate-description">{item.institution_address}</p>}{item.grade && <p className="candidate-description">Grade: {item.grade}</p>}</>}/>
      <DetailList title="Projects" items={resume.projects} renderItem={item => <><div className="candidate-item-heading"><h4>{item.name || "Project"}</h4></div>{item.description && <p className="candidate-description">{item.description}</p>}{item.technologies?.length > 0 && <div className="chips">{item.technologies.map((v,i)=><span className="skill-chip" key={i}>{v}</span>)}</div>}{item.outcomes?.length > 0 && <ul>{item.outcomes.map((v,i)=><li key={i}>{v}</li>)}</ul>}</>}/>
      <DetailList title="Certifications" items={resume.certifications} renderItem={item => <span>{item}</span>}/>
      <DetailList title="Achievements & awards" items={resume.achievements} renderItem={item => <span>{item}</span>}/>
    </section>

    {!!email?.matched_skills?.length && <div className="skill-match"><span>SKILL ALIGNMENT WITH THIS ROLE</span><div className="chips">{email.matched_skills.map(skill => <span className="skill-chip" key={skill}><Check size={12}/>{skill}</span>)}</div></div>}
    <div className="email-editor"><div className="editor-top"><span><Mail size={15}/> EMAIL COMPOSER</span><span className="editable-label">EDITABLE DRAFT</span></div><label className="editor-field"><span>SUBJECT</span><input value={email?.subject || ""} onChange={update("subject")}/></label><label className="editor-field"><span>MESSAGE</span><textarea value={[email?.greeting, email?.email_body, email?.closing, email?.candidate_name].filter(Boolean).join("\n\n")} onChange={e => {const parts=e.target.value.split(/\n\s*\n/);setEmail(prev=>({...prev,greeting:parts[0]||"",email_body:parts.slice(1,-2).join("\n\n")||parts[1]||"",closing:parts.length>2?parts[parts.length-2]:"",candidate_name:parts.length>1?parts[parts.length-1]:""}));}} rows={11}/></label><div className="editor-actions"><span><ShieldCheck size={14}/> Nothing is sent from this workspace.</span><button className="btn btn-primary" onClick={copyDraft}>{copied ? <><Check size={16}/> Copied</> : <><Clipboard size={16}/> Copy email</>}</button></div></div>
    {!!email?.personalization_points?.length && <div className="personalization"><strong><Sparkles size={15}/> Why this message is personal</strong><ul>{email.personalization_points.map((p,i)=><li key={i}>{p}</li>)}</ul></div>}
  </section>;
}

export default App;
