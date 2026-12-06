import { useState } from "react";
import { ArrowRight, AtSign, CircleHelp, Fingerprint, LoaderCircle, ShieldCheck, Sparkles, WandSparkles, Zap } from "lucide-react";
import { api, saveTokens } from "../services/api.js";
import { Brand } from "./Brand.jsx";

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

export { AuthScreen };
