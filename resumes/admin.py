from django.contrib import admin

from .models import Resume


@admin.register(Resume)
class ResumeAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "title",
        "user",
        "is_default",
        "uploaded_at",
    )
    list_filter = ("is_default", "uploaded_at")
    search_fields = ("title", "user__email")
    readonly_fields = ("uploaded_at", "updated_at")
