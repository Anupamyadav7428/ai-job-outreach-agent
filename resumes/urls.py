from django.urls import path

from .views import (
    GenerateOutreachEmailView,
    ResumeDetailView,
    ResumeDownloadView,
    ResumeListCreateView,
    SendOutreachEmailView,
    SetDefaultResumeView,
)

urlpatterns = [
    path("", ResumeListCreateView.as_view(), name="resume-list-create"),
    path(
        "send-email/",
        SendOutreachEmailView.as_view(),
        name="resume-send-email",
    ),
    path(
        "<int:pk>/generate-email/",
        GenerateOutreachEmailView.as_view(),
        name="resume-generate-email",
    ),
    path("<int:pk>/", ResumeDetailView.as_view(), name="resume-detail"),
    path(
        "<int:pk>/download/",
        ResumeDownloadView.as_view(),
        name="resume-download",
    ),
    path(
        "<int:pk>/set-default/",
        SetDefaultResumeView.as_view(),
        name="resume-set-default",
    ),
]
