from types import SimpleNamespace
from unittest import TestCase

from ai_job_agent.pipelines.email_pipeline import (\n    _build_email_subject,\n    _extract_role_from_job_description,\n)


class EmailSubjectTests(TestCase):
    def test_subject_uses_advertised_role(self):
        job = SimpleNamespace(job_title="Python Backend Developer")

        self.assertEqual(
            _build_email_subject(job),
            "Application for Python Backend Developer Position",
        )

    def test_subject_does_not_include_candidate_name(self):
        job = SimpleNamespace(job_title="AI Developer")
        candidate_name = "Anupam Yadav"

        subject = _build_email_subject(job)

        self.assertNotIn(candidate_name.lower(), subject.lower())
        self.assertEqual(subject, "Application for AI Developer Position")

    def test_subject_has_application_fallback_when_role_is_missing(self):
        job = SimpleNamespace(job_title=None, company_name=None)

        self.assertEqual(
            _build_email_subject(job),
            "Application for the Open Position",
        )

    def test_subject_uses_company_when_role_is_missing(self):
        job = SimpleNamespace(job_title=None, company_name="Acme Technologies")

        self.assertEqual(
            _build_email_subject(job),
            "Application for a Position at Acme Technologies",
        )

    def test_subject_recovers_position_label_from_job_description(self):
        job = SimpleNamespace(job_title=None, company_name=None)

        self.assertEqual(
            _build_email_subject(
                job,
                "Position: Senior Python Backend Developer\nResponsibilities: Build APIs",
            ),
            "Application for Senior Python Backend Developer Position",
        )

    def test_subject_recovers_role_from_hiring_sentence(self):
        job = SimpleNamespace(job_title=None, company_name=None)

        self.assertEqual(
            _build_email_subject(
                job,
                "We are hiring a Machine Learning Engineer to join our team.",
            ),
            "Application for Machine Learning Engineer Position",
        )

    def test_extracts_exact_role_without_replacing_it_with_a_skill(self):
        description = (
            "Software Development Engineer position at Zimong. "
            "Required skills: Java, Spring Boot, Angular."
        )

        self.assertEqual(
            _extract_role_from_job_description(description),
            "Software Development Engineer",
        )

    def test_subject_recovers_exact_role_from_application_sentence(self):
        job = SimpleNamespace(job_title=None, company_name="Zimong")

        self.assertEqual(
            _build_email_subject(
                job,
                "I am writing to apply for the Software Development Engineer position at Zimong.",
            ),
            "Application for Software Development Engineer Position",
        )

    def test_subject_does_not_duplicate_position_suffix(self):
        job = SimpleNamespace(job_title="Software Development Engineer Position")

        self.assertEqual(
            _build_email_subject(job),
            "Application for Software Development Engineer Position",
        )

    def test_subject_is_single_line_and_trimmed(self):
        job = SimpleNamespace(job_title="  Java Developer\n  ")

        self.assertEqual(
            _build_email_subject(job),
            "Application for Java Developer Position",
        )
