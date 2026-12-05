"""Focused unit tests for the section-aware splitter; Ollama is not required."""

from langchain_core.documents import Document

from ai_job_agent.pipelines.splitters import MultiHeaderSplitter


def test_multi_header_splitter_preserves_section_metadata():
    document = Document(
        page_content=(
            "Anupam Yadav\nBackend developer\n\n"
            "SKILLS\nPython, Django, PostgreSQL\n\n"
            "PROJECTS\nBuilt an outreach platform."
        ),
        metadata={"page": 0},
    )

    chunks = MultiHeaderSplitter().split_documents([document])

    assert any(chunk.metadata["section"] == "Skills" for chunk in chunks)
    assert any(chunk.metadata["section"] == "Projects" for chunk in chunks)
    assert all(chunk.metadata["page"] == 0 for chunk in chunks)


def test_multi_header_splitter_falls_back_for_unstructured_text():
    chunks = MultiHeaderSplitter().split_text("A plain resume with no headings.")

    assert len(chunks) == 1
    assert chunks[0].metadata["section"] == "General"
