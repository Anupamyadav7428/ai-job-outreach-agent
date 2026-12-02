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
