import pymupdf

from django.core.exceptions import ValidationError


MAX_RESUME_SIZE = 5 * 1024 * 1024


def validate_resume_file(file):
    if file.size > MAX_RESUME_SIZE:
        raise ValidationError("Resume size cannot exceed 5 MB.")

    if not file.name.lower().endswith(".pdf"):
        raise ValidationError("Only PDF files are allowed.")

    document = None

    try:
        file.seek(0)
        content = file.read()

        if not content.startswith(b"%PDF-"):
            raise ValidationError("Invalid PDF file.")

        document = pymupdf.open(stream=content, filetype="pdf")

        if document.needs_pass:
            raise ValidationError(
                "Password-protected PDFs are not supported."
            )

        if document.page_count < 1:
            raise ValidationError(
                "PDF must contain at least one page."
            )

    except (pymupdf.FileDataError, RuntimeError, ValueError):
        raise ValidationError("The uploaded PDF is corrupted.")

    finally:
        if document is not None:
            document.close()
        file.seek(0)
