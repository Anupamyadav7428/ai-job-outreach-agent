from types import SimpleNamespace
from unittest import TestCase

from ai_job_agent.pipelines.email_pipeline import _build_email_subject


class EmailSubjectTests(TestCase):
    def test_subject_uses_advertised_role(self):
        job = SimpleNamespace(job_title="Python Backend Developer")

        self.assertEqual(
            _build_email_subject(job),
            "Application for Python Backend Developer",
        )

    def test_subject_does_not_include_candidate_name(self):
        job = SimpleNamespace(job_title="AI Developer")
        candidate_name = "Anupam Yadav"

        subject = _build_email_subject(job)

        self.assertNotIn(candidate_name.lower(), subject.lower())
        self.assertEqual(subject, "Application for AI Developer")

    def test_subject_has_safe_fallback_when_role_is_missing(self):
        job = SimpleNamespace(job_title=None)

        self.assertEqual(
            _build_email_subject(job),
            "Professional Opportunity Inquiry",
        )

    def test_subject_is_single_line_and_trimmed(self):
        job = SimpleNamespace(job_title="  Java Developer\n  ")

        self.assertEqual(
            _build_email_subject(job),
            "Application for Java Developer",
        )
