"""Structured Pydantic contracts used by the outreach pipelines."""

from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class Experience(BaseModel):
    experience_type: Literal["full_time", "internship", "part_time", "contract", "other"] = Field(default="other", description="Employment category. Use internship for internships/trainee internships; full_time only for regular full-time employment; use part_time or contract when explicitly stated; otherwise other.")
    company: Optional[str] = Field(default=None, description="Exact employer or organization name for this work experience or internship.")
    role: Optional[str] = Field(default=None, description="Job title, position, or internship role held by the candidate.")
    duration: Optional[str] = Field(default=None, description="Exact date range as written in the resume, including start and end month/year where available; preserve words such as Present.")
    responsibilities: list[str] = Field(default_factory=list, description="Specific duties and work the candidate personally performed in this role.")
    achievements: list[str] = Field(default_factory=list, description="Measurable results, impact, awards, or accomplishments explicitly attributed to this role.")


class Project(BaseModel):
    name: Optional[str] = Field(default=None, description="Project title or product name.")
    description: Optional[str] = Field(default=None, description="What the project does, its purpose, and the candidate's contribution.")
    technologies: list[str] = Field(default_factory=list, description="Programming languages, frameworks, libraries, databases, cloud services, and tools actually used.")
    outcomes: list[str] = Field(default_factory=list, description="Demonstrable project results, features delivered, scale, or measurable impact; do not invent metrics.")


class Education(BaseModel):
    degree: Optional[str] = Field(default=None, description="Exact degree, diploma, or qualification pursued or completed, e.g. B.Tech, B.Sc, MBA.")
    field_of_study: Optional[str] = Field(default=None, description="Major, specialization, branch, or subject such as Computer Science or Artificial Intelligence, only when stated.")
    institution: Optional[str] = Field(default=None, description="Full college, university, school, or educational institution name.")
    institution_address: Optional[str] = Field(default=None, description="College or institution address/location exactly as provided in the resume, including city, state, or country when present. Do not guess or look it up.")
    start_year: Optional[str] = Field(default=None, description="Start year or start date of this qualification, exactly as stated.")
    end_year: Optional[str] = Field(default=None, description="Completion or expected completion year/date, exactly as stated.")
    graduation_year: Optional[str] = Field(default=None, description="Graduation or expected graduation year exactly as stated; use this as the end year when appropriate.")
    grade: Optional[str] = Field(default=None, description="CGPA, GPA, percentage, class/division, or grade exactly as stated in the resume.")


class TimelineGap(BaseModel):
    previous_item: Optional[str] = Field(default=None, description="The preceding work role or education qualification in the timeline.")
    next_item: Optional[str] = Field(default=None, description="The following work role or education qualification in the timeline.")
    from_period: str = Field(description="End of the preceding dated period, formatted as YYYY-MM.")
    to_period: str = Field(description="Start of the following dated period, formatted as YYYY-MM.")
    gap_months: int = Field(description="Deterministically calculated number of whole calendar months between the two periods.")
    gap_label: str = Field(description="Human-readable gap duration, for example '3 years' or '4 years 2 months'.")


class ContactDetails(BaseModel):
    name: Optional[str] = Field(default=None, description="Candidate's full name; this person is the email sender, never the recruiter recipient.")
    email: Optional[EmailStr] = Field(default=None, description="Candidate's own email address from the resume; never use it as the employer recipient.")
    phone: Optional[str] = Field(default=None, description="Candidate's phone number exactly as written.")
    linkedin: Optional[str] = Field(default=None, description="Candidate's complete LinkedIn profile URL.")
    github: Optional[str] = Field(default=None, description="Candidate's complete GitHub profile URL.")
    portfolio: Optional[str] = Field(default=None, description="Candidate's personal website or portfolio URL, excluding LinkedIn and GitHub.")


class ResumeProfile(BaseModel):
    """Facts extracted from a candidate resume; missing facts remain empty."""

    contact: ContactDetails = Field(default_factory=ContactDetails, description="Candidate identity and contact details. Candidate is the sender/applicant.")
    professional_summary: Optional[str] = Field(default=None, description="Resume's own professional summary or objective, preserving stated experience and specialization.")
    skills: list[str] = Field(default_factory=list, description="Explicitly listed technical and professional skills.")
    experience: list[Experience] = Field(default_factory=list, description="Full-time roles, internships, part-time roles, and contract roles as separate entries, each classified by experience_type.")
    total_experience_months: Optional[int] = Field(default=None, description="One combined total calculated from parseable full-time, internship, part-time, and contract date ranges in whole months. Overlapping periods count only once; no separate full-time or internship totals are calculated.")
    total_experience_label: Optional[str] = Field(default=None, description="Human-readable calculated total, such as '2 years 4 months'. Only populate when total_experience_months is available.")
    experience_gaps: list[TimelineGap] = Field(default_factory=list, description="Chronological gaps between separately listed work or internship periods, calculated only from explicit dates. These are periods with no listed work, not proof of unemployment or a reason for the break.")
    projects: list[Project] = Field(default_factory=list, description="Relevant academic, personal, internship, and professional projects.")
    education: list[Education] = Field(default_factory=list, description="All education entries, including in-progress qualifications. Extract explicit start and end years when shown; never infer them from typical course duration.")
    education_gaps: list[TimelineGap] = Field(default_factory=list, description="Chronological gaps between education periods, calculated only when the previous qualification end year and next qualification start year are explicitly available. These are timeline gaps, not an inferred reason for the break.")
    certifications: list[str] = Field(default_factory=list, description="Certifications and completed courses explicitly listed.")
    achievements: list[str] = Field(default_factory=list, description="Awards, recognitions, publications, and other accomplishments not already assigned to a role.")


class JobDescriptionProfile(BaseModel):
    """Normalized job requirements extracted from pasted job-description text."""

    company_name: Optional[str] = Field(default=None, description="Hiring company name from the job posting, not a candidate's current or previous employer.")
    job_title: Optional[str] = Field(default=None, description="Exact advertised position title.")
    location: Optional[str] = Field(default=None, description="Work location, remote/hybrid arrangement, or city/country.")
    employment_type: Optional[str] = Field(default=None, description="Employment arrangement such as full-time, internship, contract, or part-time.")
    seniority: Optional[str] = Field(default=None, description="Advertised experience level or seniority, e.g. entry-level, junior, mid-level, or senior.")
    required_skills: list[str] = Field(default_factory=list, description="Mandatory skills and technologies explicitly marked as required or essential.")
    preferred_skills: list[str] = Field(default_factory=list, description="Nice-to-have skills, bonus qualifications, or preferred technologies.")
    responsibilities: list[str] = Field(default_factory=list, description="Main duties and outcomes expected from the person hired.")
    qualifications: list[str] = Field(default_factory=list, description="Required education, years of experience, certifications, and other eligibility criteria.")
    company_context: Optional[str] = Field(default=None, description="Relevant company, product, team, or domain context stated in the posting.")
    recipient_name: Optional[str] = Field(default=None, description="Recruiter or hiring contact name explicitly provided by the user; not the candidate.")
    recipient_email: Optional[EmailStr] = Field(default=None, description="One recruiter or hiring contact email; when multiple are listed, retain the first valid address. Never use the candidate's email.")

    @field_validator("recipient_email", mode="before")
    @classmethod
    def normalize_recipient_email(cls, value):
        """Accept one address when model output contains several contacts."""
        import re

        if value is None:
            return None
        if not isinstance(value, str):
            return value

        text = value.strip()
        if text.lower() in {"", "not provided", "not available", "n/a", "none", "null", "unknown"}:
            return None

        # Extract one address before EmailStr validation. This handles model output
        # such as "first@example.com, second@example.com" for a single-email field.
        matches = re.findall(
            r"[A-Za-z0-9.!#$%&'*+/=?^_{}|~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+",
            text,
        )
        return matches[0] if matches else None


class OutreachEmail(BaseModel):
    """Draft only; this pipeline never sends an email."""

    subject: str = Field(description="Concise, relevant email subject line.")
    recipient: Optional[EmailStr] = Field(default=None, description="Employer/recruiter destination email supplied by the candidate; never the candidate's own email.")
    greeting: str = Field(description="Greeting addressed to the recruiter only. Use 'Hello,' if their name is unknown.")
    email_body: str = Field(description="Short, professional plain-text body connecting verified candidate experience and skills to this specific role.")
    closing: str = Field(description="Professional sign-off; candidate contact details may be appended only when present in the resume.")
    candidate_name: str = Field(default="", description="Candidate's full name as sender/signature, not the recipient. The pipeline fills this from the resume; it may be omitted by the model.")
    matched_skills: list[str] = Field(default_factory=list, description="Skills supported by the resume that directly overlap with job requirements.")
    personalization_points: list[str] = Field(default_factory=list, description="Brief factual reasons the draft is tailored to this role, based only on resume and job-posting evidence.")

    @field_validator("recipient", mode="before")
    @classmethod
    def normalize_missing_recipient(cls, value):
        if isinstance(value, str) and value.strip().lower() in {
            "", "not provided", "not available", "n/a", "none", "null", "unknown"
        }:
            return None
        return value
