from django.db import transaction
from rest_framework import serializers

from .models import Resume


class ResumeSerializer(serializers.ModelSerializer):
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = Resume
        fields = [
            "id",
            "title",
            "file_name",
            "is_default",
            "uploaded_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_file_name(self, obj):
        return obj.file.name.rsplit("/", 1)[-1]


class ResumeCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = ["id", "title", "file"]
        read_only_fields = ["id"]

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Resume title cannot be empty."
            )

        return value

    @transaction.atomic
    def create(self, validated_data):
        user = self.context["request"].user
        has_default = Resume.objects.filter(
            user=user,
            is_default=True,
        ).exists()

        return Resume.objects.create(
            user=user,
            is_default=not has_default,
            **validated_data,
        )


class ResumeUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = ["title"]

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Resume title cannot be empty."
            )

        return value


class GenerateOutreachEmailRequestSerializer(serializers.Serializer):
    job_description = serializers.CharField(
        min_length=30,
        max_length=20000,
        trim_whitespace=True,
    )
