from pathlib import Path
from io import BytesIO

import pymupdf
from docx import Document as DocxDocument

from django.core.exceptions import ValidationError


MAX_RESUME_SIZE = 5 * 1024 * 1024


def validate_resume_file(file):
    if file.size > MAX_RESUME_SIZE:
        raise ValidationError("Resume size cannot exceed 5 MB.")

    extension = Path(file.name).suffix.lower()
    if extension not in {".pdf", ".docx"}:
        raise ValidationError(
            "Unsupported file type. Upload a PDF or Word document (.docx). "
            "Legacy .doc files are not supported; save them as .docx first."
        )

    pdf_document = None
    try:
        file.seek(0)
        content = file.read()
        if extension == ".pdf":
            if not content.startswith(b"%PDF-"):
                raise ValidationError("Invalid PDF file.")
            pdf_document = pymupdf.open(stream=content, filetype="pdf")
            if pdf_document.needs_pass:
                raise ValidationError("Password-protected PDFs are not supported.")
            if pdf_document.page_count < 1:
                raise ValidationError("PDF must contain at least one page.")
        else:
            if not content.startswith(b"PK"):
                raise ValidationError("Invalid Word document. Upload a valid .docx file.")
            try:
                word_document = DocxDocument(BytesIO(content))
                if not (word_document.paragraphs or word_document.tables):
                    raise ValidationError("The Word document is empty.")
            except ValidationError:
                raise
            except Exception as exc:
                raise ValidationError("The Word document is corrupted or invalid.") from exc
    except (pymupdf.FileDataError, RuntimeError, ValueError):
        raise ValidationError("The uploaded resume is corrupted or invalid.")
    finally:
        if pdf_document is not None:
            pdf_document.close()
        file.seek(0)
