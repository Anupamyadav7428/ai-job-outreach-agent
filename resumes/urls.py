from django.urls import path

from .views import (
    ResumeDetailView,
    ResumeDownloadView,
    ResumeListCreateView,
    SetDefaultResumeView,
)

urlpatterns = [
    path("", ResumeListCreateView.as_view(), name="resume-list-create"),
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
