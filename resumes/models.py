import uuid

from django.conf import settings
from django.db import models

from .validators import validate_resume_file


def resume_upload_path(instance, filename):
    return f"resumes/{instance.user_id}/{uuid.uuid4()}.pdf"


class Resume(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="resumes",
    )
    title = models.CharField(max_length=255)
    file = models.FileField(
        upload_to=resume_upload_path,
        validators=[validate_resume_file],
    )
    # SHA-256 of the PDF bytes; filename/title are not used for deduplication.
    file_hash = models.CharField(max_length=64, blank=True, db_index=True)
    is_default = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-uploaded_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(is_default=True),
                name="one_default_resume_per_user",
            )
        ]

    def __str__(self):
        return f"{self.title} - {self.user.email}"


class ResumeProcessingCache(models.Model):
    """User-scoped parsed resume data and document embeddings."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="resume_processing_caches",
    )
    file_hash = models.CharField(max_length=64)
    resume_profile = models.JSONField()
    chunks = models.JSONField(default=list)
    embeddings = models.JSONField(default=list)
    extraction_model = models.CharField(max_length=100)
    embedding_model = models.CharField(max_length=100)
    pipeline_version = models.CharField(max_length=30, default="1")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "file_hash"],
                name="unique_user_resume_processing_cache",
            )
        ]
        indexes = [
            models.Index(fields=["user", "file_hash"]),
        ]

    def __str__(self):
        return f"Resume cache {self.file_hash[:12]} for user {self.user_id}"
