import { BriefcaseBusiness, Check, CheckCircle2, Clipboard, LoaderCircle, Mail, Send, ShieldCheck, Sparkles, UserRound } from "lucide-react";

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

function parseEmailMessage(value) {
  const paragraphs = String(value || "")
    .split(/\n\s*\n/)
    .map(part => part.trim())
    .filter(Boolean);

  if (!paragraphs.length) {
    return { greeting: "", email_body: "", closing: "" };
  }

  const greeting = paragraphs[0];
  const signoffPattern = /^(?:best regards|kind regards|warm regards|regards|sincerely|respectfully|thank you|thanks|best)[,!]?$/i;
  const closingIndex = paragraphs.findIndex((paragraph, index) =>
    index > 0 && signoffPattern.test(paragraph)
  );

  if (closingIndex === -1) {
    return {
      greeting,
      email_body: paragraphs.slice(1).join("\n\n"),
      closing: ""
    };
  }

  return {
    greeting,
    email_body: paragraphs.slice(1, closingIndex).join("\n\n"),
    closing: paragraphs.slice(closingIndex).join("\n\n")
  };
}

function ResultPanel({ result, email, selectedResumeName, setEmail, copyDraft, copied, sendEmail, sending, sent }) {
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
    <div className="email-editor"><div className="editor-top"><span><Mail size={15}/> EMAIL COMPOSER</span><span className="editable-label">{selectedResumeName ? `ATTACHMENT: ${selectedResumeName}` : "EDITABLE DRAFT"}</span></div><label className="editor-field"><span>SUBJECT</span><input value={email?.subject || ""} onChange={update("subject")}/></label><label className="editor-field"><span>MESSAGE</span><textarea value={[email?.greeting, email?.email_body, email?.closing].filter(Boolean).join("\n\n")} onChange={e => {const parsed=parseEmailMessage(e.target.value);setEmail(prev=>({...prev,...parsed}));}} rows={11}/></label>    <div className="editor-actions"><span><ShieldCheck size={14}/> {selectedResumeName ? `Selected resume attached: ${selectedResumeName}` : "Review your draft before sending."}</span><div className="editor-action-buttons"><button className="btn btn-secondary" onClick={copyDraft}>{copied ? <><Check size={16}/> Copied</> : <><Clipboard size={16}/> Copy email</>}</button><button className="btn btn-primary" onClick={sendEmail} disabled={sending || sent || !email?.subject?.trim() || ![email?.greeting, email?.email_body, email?.closing].some(part => part?.trim())}>{sending ? <><LoaderCircle className="spin" size={16}/> Sending…</> : sent ? <><CheckCircle2 size={16}/> Email sent</> : <><Send size={16}/> Send email</>}</button></div></div></div>
    {!!email?.personalization_points?.length && <div className="personalization"><strong><Sparkles size={15}/> Why this message is personal</strong><ul>{email.personalization_points.map((p,i)=><li key={i}>{p}</li>)}</ul></div>}
  </section>;
}

export { ResultPanel };
