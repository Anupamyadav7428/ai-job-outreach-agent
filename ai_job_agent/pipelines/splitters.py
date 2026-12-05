"""Header-aware splitter for resume and job-description documents."""

import os
import re

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter


SECTION_HEADERS = {
    "summary": "Summary", "professional summary": "Summary", "profile": "Summary",
    "objective": "Summary", "career objective": "Summary",
    "skills": "Skills", "technical skills": "Skills", "core competencies": "Skills",
    "experience": "Experience", "work experience": "Experience",
    "professional experience": "Experience", "employment history": "Experience",
    "internships": "Experience", "projects": "Projects", "personal projects": "Projects",
    "academic projects": "Projects", "education": "Education",
    "academic background": "Education", "certifications": "Certifications",
    "licenses": "Certifications", "achievements": "Achievements", "awards": "Achievements",
    "responsibilities": "Responsibilities", "requirements": "Requirements",
    "qualifications": "Qualifications", "about the role": "Role",
    "what you'll do": "Responsibilities", "what you will do": "Responsibilities",
    "what we're looking for": "Requirements", "what we are looking for": "Requirements",
    "preferred qualifications": "Preferred Qualifications",
    "preferred skills": "Preferred Qualifications",
}

_HEADER_LOOKUP = {key.casefold(): value for key, value in SECTION_HEADERS.items()}
_HEADER_PATTERN = re.compile(
    r"^\s{0,4}(?:#{1,3}\s*)?([A-Za-z][A-Za-z &/’'()_-]{1,55})\s*:?[ \t]*$",
    re.MULTILINE,
)


class MultiHeaderSplitter:
    """Split on known section headings and recursively chunk long sections."""

    def __init__(
        self,
        chunk_size: int | None = None,
        chunk_overlap: int | None = None,
    ):
        chunk_size = chunk_size or int(os.getenv("RESUME_CHUNK_SIZE", "1200"))
        chunk_overlap = (
            chunk_overlap
            if chunk_overlap is not None
            else int(os.getenv("RESUME_CHUNK_OVERLAP", "150"))
        )
        if chunk_size <= 0:
            raise ValueError("RESUME_CHUNK_SIZE must be greater than zero.")
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            raise ValueError(
                "RESUME_CHUNK_OVERLAP must be non-negative and smaller "
                "than RESUME_CHUNK_SIZE."
            )

        self.chunker = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""],
        )

    def split_documents(self, documents: list[Document]) -> list[Document]:
        chunks: list[Document] = []
        for document in documents:
            chunks.extend(self.split_text(document.page_content, document.metadata))
        return chunks

    def split_text(self, text: str, metadata: dict | None = None) -> list[Document]:
        metadata = dict(metadata or {})
        matches = []
        for match in _HEADER_PATTERN.finditer(text):
            normalized = re.sub(r"\s+", " ", match.group(1)).strip().casefold()
            if normalized in _HEADER_LOOKUP:
                matches.append((match.start(), match.end(), _HEADER_LOOKUP[normalized]))

        sections: list[tuple[str, str]] = []
        if not matches:
            sections.append(("General", text))
        else:
            if text[:matches[0][0]].strip():
                sections.append(("General", text[:matches[0][0]]))
            for index, (start, end, title) in enumerate(matches):
                next_start = matches[index + 1][0] if index + 1 < len(matches) else len(text)
                sections.append((title, text[end:next_start]))

        output: list[Document] = []
        for section, content in sections:
            content = content.strip()
            if not content:
                continue
            section_doc = Document(
                page_content=content,
                metadata={**metadata, "section": section},
            )
            output.extend(self.chunker.split_documents([section_doc]))
        return output
