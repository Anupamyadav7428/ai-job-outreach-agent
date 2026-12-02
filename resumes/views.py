from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Resume
from .serializers import (
    ResumeCreateSerializer,
    ResumeSerializer,
    ResumeUpdateSerializer,
)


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
            filename=f"{resume.title}.pdf",
            content_type="application/pdf",
        )
