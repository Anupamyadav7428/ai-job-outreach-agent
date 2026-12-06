import { api, readTokens, clearTokens, draftStorageKey } from "./services/api.js";
import { Brand } from "./components/Brand.jsx";
import { AuthScreen } from "./components/AuthScreen.jsx";
import { ResumeLibrary } from "./components/ResumeLibrary.jsx";
import { ResultPanel } from "./components/ResultPanel.jsx";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, BriefcaseBusiness, Check, CheckCircle2, ChevronDown, CircleHelp,
  CloudUpload, FileText, LayoutDashboard, LoaderCircle, LogOut, Mail, Menu,
  Plus, RefreshCw, ShieldCheck, Sparkles, X, Zap, WandSparkles
} from "lucide-react";



function normalizeEmailDraft(email) {
  if (!email) return email;

  const bodyParagraphs = String(email.email_body || "")
    .split(/\n\s*\n/)
    .map(part => part.trim())
    .filter(Boolean);
  const bodyParagraphSet = new Set(bodyParagraphs);
  const closingParagraphs = String(email.closing || "")
    .split(/\n\s*\n/)
    .map(part => part.trim())
    .filter(Boolean);

  return {
    ...email,
    closing: closingParagraphs
      .filter(paragraph => !bodyParagraphSet.has(paragraph))
      .join("\n\n")
  };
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
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Restore the latest generated draft for this account after a page refresh.
  useEffect(() => {
    const key = draftStorageKey(user?.email);
    if (!key) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (!saved?.result) return;
      setResult(saved.result);
      setEditedEmail(normalizeEmailDraft(saved.editedEmail || saved.result.email || null));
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
    try { await api(`/resumes/${id}/`, { method: "DELETE" }); if (String(selectedId) === String(id)) { setResult(null); setEditedEmail(null); setEmailSent(false); const key = draftStorageKey(user?.email); if (key) localStorage.removeItem(key); } await loadWorkspace(); setNotice("Resume deleted."); }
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
    setLoading(true); setError(""); setNotice(""); setResult(null); setEditedEmail(null); setEmailSent(false);
    try {
      const data = await api(`/resumes/${selectedId}/generate-email/`, { method: "POST", body: JSON.stringify({ job_description: jobDescription.trim(), employer_email: recipientEmail.trim() }) });
      setResult(data); setEditedEmail(normalizeEmailDraft(data.email)); setActiveTab("compose"); setNotice("Your personalized email draft is ready.");
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  async function copyDraft() {
    if (!editedEmail) return;
    const draft = normalizeEmailDraft(editedEmail);
    const text = [draft.subject, "", draft.greeting, draft.email_body, draft.closing].filter(Boolean).join("\n\n");
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setError("Clipboard access was blocked by your browser."); }
  }
  async function sendEmail() {
    if (!editedEmail) return;
    const recipient = recipientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      setError("Enter a valid HR or recruiter email address.");
      return;
    }
    const body = [editedEmail.greeting, editedEmail.email_body, editedEmail.closing]
      .filter(part => part?.trim())
      .join("\n\n");
    setSendingEmail(true); setError(""); setNotice("");
    try {
      const response = await api("/resumes/send-email/", {
        method: "POST",
        body: JSON.stringify({
          recipient,
          resume_id: Number(selectedId),
          subject: editedEmail.subject.trim(),
          body
        })
      });
      setEmailSent(true);
      setNotice(response.message || "Email sent successfully.");
    } catch (err) { setError(err.message); }
    finally { setSendingEmail(false); }
  }
  async function logout() {
    const current = readTokens();
    try { if (current?.refresh) await api("/auth/logout/", { method: "POST", body: JSON.stringify({ refresh: current.refresh }) }, false); } catch {}
    clearTokens(); setTokenState(null); setUser(null); setResumes([]); setResult(null); setEmailSent(false);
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
              <label className="recipient-field"><span><Mail size={14}/> RECIPIENT EMAIL (HR / RECRUITER)</span><input type="email" value={recipientEmail} onChange={e => {setRecipientEmail(e.target.value);setEmailSent(false);}} placeholder="hr@company.com" autoComplete="email" required/></label>
              <label className="textarea-wrap"><textarea value={jobDescription} onChange={e => setJobDescription(e.target.value)} placeholder={"Paste the role, responsibilities and requirements here…\n\nThe more context you share, the more specific your outreach can be."} maxLength={20000}/><span className="textarea-footer"><span><ShieldCheck size={13}/> Your job description is used only to generate this draft.</span><span>{jobDescription.length.toLocaleString()} / 20,000</span></span></label>
              <div className="generate-row"><div className="generate-note"><Sparkles size={16}/><span>Resume + role analysis <b>·</b> Personalized draft</span></div><button className="btn btn-primary generate-btn" onClick={generate} disabled={loading || !resumes.length || jobDescription.trim().length < 30 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())}>{loading ? <><LoaderCircle className="spin" size={17}/> Building your draft…</> : <><WandSparkles size={17}/> Generate outreach <ArrowRight size={16}/></>}</button></div>
            </section>
            {result && <ResultPanel result={result} email={editedEmail || result.email} selectedResumeName={selectedResume?.title} setEmail={updater => {setEditedEmail(updater);setEmailSent(false);}} copyDraft={copyDraft} copied={copied} sendEmail={sendEmail} sending={sendingEmail} sent={emailSent}/>}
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





export default App;
