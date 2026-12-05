"""Structured Pydantic contracts used by the outreach pipelines."""

from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class Experience(BaseModel):
    company: Optional[str] = None
    role: Optional[str] = None
    duration: Optional[str] = None
    responsibilities: list[str] = Field(default_factory=list)
    achievements: list[str] = Field(default_factory=list)


class Project(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    technologies: list[str] = Field(default_factory=list)
    outcomes: list[str] = Field(default_factory=list)


class Education(BaseModel):
    degree: Optional[str] = None
    institution: Optional[str] = None
    graduation_year: Optional[str] = None


class ContactDetails(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    linkedin: Optional[str] = None
    github: Optional[str] = None
    portfolio: Optional[str] = None


class ResumeProfile(BaseModel):
    """Facts extracted from a candidate resume; missing facts remain empty."""

    contact: ContactDetails = Field(default_factory=ContactDetails)
    professional_summary: Optional[str] = None
    skills: list[str] = Field(default_factory=list)
    experience: list[Experience] = Field(default_factory=list)
    projects: list[Project] = Field(default_factory=list)
    education: list[Education] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    achievements: list[str] = Field(default_factory=list)


class JobDescriptionProfile(BaseModel):
    """Normalized job requirements extracted from pasted job-description text."""

    company_name: Optional[str] = None
    job_title: Optional[str] = None
    location: Optional[str] = None
    employment_type: Optional[str] = None
    seniority: Optional[str] = None
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)
    qualifications: list[str] = Field(default_factory=list)
    company_context: Optional[str] = None
    recipient_name: Optional[str] = None
    recipient_email: Optional[EmailStr] = None


class OutreachEmail(BaseModel):
    """Draft only; this pipeline never sends an email."""

    subject: str
    recipient: Optional[EmailStr] = None
    greeting: str

    email_body: str
    closing: str
    candidate_name: str
    matched_skills: list[str] = Field(default_factory=list)
    personalization_points: list[str] = Field(default_factory=list)

    @field_validator("recipient", mode="before")
    @classmethod
    def normalize_missing_recipient(cls, value):
        if isinstance(value, str) and value.strip().lower() in {
            "", "not provided", "not available", "n/a", "none", "null", "unknown"
        }:
            return None
        return value
