# Generated for resume content hashing and user-scoped processing cache.

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("resumes", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="resume",
            name="file_hash",
            field=models.CharField(blank=True, db_index=True, max_length=64),
        ),
        migrations.CreateModel(
            name="ResumeProcessingCache",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("file_hash", models.CharField(max_length=64)),
                ("resume_profile", models.JSONField()),
                ("chunks", models.JSONField(default=list)),
                ("embeddings", models.JSONField(default=list)),
                ("extraction_model", models.CharField(max_length=100)),
                ("embedding_model", models.CharField(max_length=100)),
                ("pipeline_version", models.CharField(default="1", max_length=30)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("user", models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name="resume_processing_caches",
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
        ),
        migrations.AddConstraint(
            model_name="resumeprocessingcache",
            constraint=models.UniqueConstraint(
                fields=("user", "file_hash"),
                name="unique_user_resume_processing_cache",
            ),
        ),
        migrations.AddIndex(
            model_name="resumeprocessingcache",
            index=models.Index(
                fields=["user", "file_hash"],
                name="resumes_res_user_id_1a2b3c_idx",
            ),
        ),
    ]
