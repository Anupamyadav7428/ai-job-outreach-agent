from django.db import transaction
from rest_framework import serializers

from .models import Resume
from .utils import calculate_file_hash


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
        uploaded_file = validated_data["file"]
        file_hash = calculate_file_hash(uploaded_file)
        uploaded_file.seek(0)
        has_default = Resume.objects.filter(
            user=user,
            is_default=True,
        ).exists()

        return Resume.objects.create(
            user=user,
            file_hash=file_hash,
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
    # Employer/recruiter identity is entered by the candidate using the app.
    # These are recipient details, not details extracted from the candidate's CV.
    employer_name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
        trim_whitespace=True,
    )
    employer_email = serializers.EmailField(
        required=False,
        allow_blank=True,
    )


class SendOutreachEmailSerializer(serializers.Serializer):
    recipient = serializers.EmailField()
    resume_id = serializers.IntegerField(min_value=1)
    subject = serializers.CharField(
        max_length=998,
        trim_whitespace=True,
    )
    body = serializers.CharField(
        max_length=20000,
        trim_whitespace=True,
    )

    def validate_subject(self, value):
        if not value:
            raise serializers.ValidationError("Email subject cannot be empty.")
        if "\r" in value or "\n" in value:
            raise serializers.ValidationError(
                "Email subject cannot contain line breaks."
            )
        return value

    def validate_body(self, value):
        if not value:
            raise serializers.ValidationError("Email message cannot be empty.")
        return value
