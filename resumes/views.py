import logging
import mimetypes

from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ai_job_agent.pipelines.email_pipeline import generate_outreach_email
from tools.sendmail import EmailDeliveryNotConfigured, send_email

from .models import Resume, ResumeProcessingCache
from .serializers import (
    GenerateOutreachEmailRequestSerializer,
    ResumeCreateSerializer,
    ResumeSerializer,
    ResumeUpdateSerializer,
    SendOutreachEmailSerializer,
)
from .utils import calculate_file_hash


logger = logging.getLogger(__name__)


class ResumeListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Resume.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ResumeCreateSerializer
        return ResumeSerializer


class ResumeDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Resume.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return ResumeUpdateSerializer
        return ResumeSerializer

    def perform_destroy(self, instance):
        file_name = instance.file.name
        storage = instance.file.storage
        was_default = instance.is_default
        user = instance.user
        file_hash = instance.file_hash

        with transaction.atomic():
            instance.delete()

            if was_default:
                next_resume = (
                    Resume.objects.filter(user=user)
                    .order_by("-uploaded_at")
                    .first()
                )
                if next_resume:
                    next_resume.is_default = True
                    next_resume.save(
                        update_fields=["is_default", "updated_at"]
                    )

            # Keep a shared content cache while another saved resume uses it.
            if file_hash and not Resume.objects.filter(
                user=user,
                file_hash=file_hash,
            ).exists():
                ResumeProcessingCache.objects.filter(
                    user=user,
                    file_hash=file_hash,
                ).delete()

            transaction.on_commit(
                lambda: storage.delete(file_name)
            )


class SetDefaultResumeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        resume = get_object_or_404(
            Resume,
            pk=pk,
            user=request.user,
        )

        with transaction.atomic():
            Resume.objects.filter(
                user=request.user,
                is_default=True,
            ).exclude(pk=resume.pk).update(is_default=False)

            if not resume.is_default:
                resume.is_default = True
                resume.save(update_fields=["is_default", "updated_at"])

        return Response(
            {"message": "Default resume updated successfully."},
            status=status.HTTP_200_OK,
        )


class ResumeDownloadView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        resume = get_object_or_404(
            Resume,
            pk=pk,
            user=request.user,
        )

        if not resume.file:
            return Response(
                {"detail": "Resume file not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        return FileResponse(
            resume.file.open("rb"),
            as_attachment=True,
            filename=f"{resume.title}.{resume.file.name.rsplit('.', 1)[-1]}",
            content_type=(
                "application/pdf"
                if resume.file.name.lower().endswith(".pdf")
                else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            ),
        )


class GenerateOutreachEmailView(APIView):
    """Generate a draft using one of the authenticated user's saved resumes."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        resume = get_object_or_404(
            Resume,
            pk=pk,
            user=request.user,
        )
        request_serializer = GenerateOutreachEmailRequestSerializer(
            data=request.data
        )
        request_serializer.is_valid(raise_exception=True)

        try:
            resume.file.open("rb")
            try:
                # Backfill hashes for resumes uploaded before this feature.
                if not resume.file_hash:
                    resume.file_hash = calculate_file_hash(resume.file)
                    resume.save(update_fields=["file_hash"])

                result = generate_outreach_email(
                    resume_source=resume.file,
                    job_description_text=request_serializer.validated_data[
                        "job_description"
                    ],
                    user_id=request.user.pk,
                    resume_hash=resume.file_hash,
                    employer_name=request_serializer.validated_data.get(
                        "employer_name", ""
                    ),
                    employer_email=request_serializer.validated_data.get(
                        "employer_email", ""
                    ),
                )
            finally:
                resume.file.close()
        except ValueError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception:
            logger.exception(
                "Outreach email generation failed for resume %s",
                resume.pk,
            )
            return Response(
                {
                    "detail": (
                        "The AI pipeline could not complete. "
                        "Check that Ollama is running and the configured "
                        "chat and embedding models are available."
                    )
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(result, status=status.HTTP_200_OK)


class SendOutreachEmailView(APIView):
    """Send the user's reviewed outreach draft through configured SMTP."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = SendOutreachEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data
        resume = get_object_or_404(
            Resume,
            pk=email["resume_id"],
            user=request.user,
        )
        if not resume.file:
            return Response(
                {"detail": "The selected resume file could not be found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        try:
            resume.file.open("rb")
            try:
                resume_content = resume.file.read()
            finally:
                resume.file.close()

            extension = resume.file.name.rsplit(".", 1)[-1].lower()
            filename = f"{resume.title}.{extension}"
            mime_type = (
                mimetypes.guess_type(filename)[0]
                or (
                    "application/pdf"
                    if extension == "pdf"
                    else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                )
            )
            send_email(
                to=email["recipient"],
                subject=email["subject"],
                body=email["body"],
                reply_to=request.user.email,
                attachment={
                    "filename": filename,
                    "content": resume_content,
                    "mime_type": mime_type,
                },
            )
        except EmailDeliveryNotConfigured as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except Exception:
            logger.exception(
                "Outreach email delivery failed for user %s",
                request.user.pk,
            )
            return Response(
                {
                    "detail": (
                        "Email could not be sent. Check the email server "
                        "configuration and try again."
                    )
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"message": "Email sent successfully."},
            status=status.HTTP_200_OK,
        )
