import hashlib
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from .models import Resume
from .utils import calculate_file_hash


class CalculateFileHashTests(SimpleTestCase):
    def test_same_bytes_produce_same_hash_regardless_of_filename(self):
        first_upload = BytesIO(b"identical resume PDF bytes")
        second_upload = BytesIO(b"identical resume PDF bytes")

        self.assertEqual(
            calculate_file_hash(first_upload),
            calculate_file_hash(second_upload),
        )

    def test_different_bytes_produce_different_hashes(self):
        first_upload = BytesIO(b"resume version one")
        second_upload = BytesIO(b"resume version two")

        self.assertNotEqual(
            calculate_file_hash(first_upload),
            calculate_file_hash(second_upload),
        )

    def test_hash_matches_sha256_and_preserves_file_position(self):
        content = b"resume content"
        uploaded_file = BytesIO(content)
        uploaded_file.seek(4)

        actual_hash = calculate_file_hash(uploaded_file)

        self.assertEqual(actual_hash, hashlib.sha256(content).hexdigest())
        self.assertEqual(uploaded_file.tell(), 4)


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="outreach@example.com",
)
class SendOutreachEmailTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            email="applicant@example.com",
            password="test-password",
        )
        self.resume = Resume.objects.create(
            user=self.user,
            title="Anupam Yadav Resume",
            file=SimpleUploadedFile(
                "resume.pdf",
                b"%PDF-1.4 test resume",
                content_type="application/pdf",
            ),
            is_default=True,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)
        self.url = "/api/resumes/send-email/"

    def test_sends_reviewed_message_to_requested_recipient(self):
        response = self.client.post(
            self.url,
            {
                "recipient": "recruiter@example.com",
                "resume_id": self.resume.pk,
                "subject": "Backend Developer application",
                "body": "Hello,\n\nI am interested in the role.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["recruiter@example.com"])
        self.assertEqual(mail.outbox[0].subject, "Backend Developer application")
        self.assertEqual(mail.outbox[0].body, "Hello,\n\nI am interested in the role.")
        self.assertEqual(mail.outbox[0].reply_to, ["applicant@example.com"])
        self.assertEqual(len(mail.outbox[0].attachments), 1)
        filename, content, mime_type = mail.outbox[0].attachments[0]
        self.assertEqual(filename, "Anupam Yadav Resume.pdf")
        self.assertEqual(content, b"%PDF-1.4 test resume")
        self.assertEqual(mime_type, "application/pdf")

    def test_rejects_invalid_recipient_without_sending(self):
        response = self.client.post(
            self.url,
            {
                "recipient": "not-an-email",
                "resume_id": self.resume.pk,
                "subject": "Application",
                "body": "Hello, recruiter.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(len(mail.outbox), 0)

    def test_rejects_subject_line_breaks_without_sending(self):
        response = self.client.post(
            self.url,
            {
                "recipient": "recruiter@example.com",
                "resume_id": self.resume.pk,
                "subject": "Application\nBcc: other@example.com",
                "body": "Hello, recruiter.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend",
    )
    def test_reports_delivery_unconfigured_instead_of_claiming_success(self):
        response = self.client.post(
            self.url,
            {
                "recipient": "recruiter@example.com",
                "resume_id": self.resume.pk,
                "subject": "Application",
                "body": "Hello, recruiter.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 503)
