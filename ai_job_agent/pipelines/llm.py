"""Shared Ollama model factories."""

import os

from langchain_ollama import ChatOllama, OllamaEmbeddings


def _build_chat_model(temperature: float) -> ChatOllama:
    """Build the configured local chat model with a task-specific temperature."""
    return ChatOllama(
        model=os.getenv("OLLAMA_MODEL", "qwen3.5:4b"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=temperature,
        # Qwen reasoning can consume a large amount of time and may leave the
        # structured response channel empty on some Ollama/model combinations.
        reasoning=False,
        # The resume profile and retrieved passages can consume several thousand
        # tokens. Keep enough context available for the complete structured reply.
        num_ctx=int(os.getenv("OLLAMA_NUM_CTX", "8192")),
        num_predict=int(os.getenv("OLLAMA_NUM_PREDICT", "2048")),
    )


def get_extraction_model() -> ChatOllama:
    """Return a deterministic model for resume and job-description extraction."""
    return _build_chat_model(float(os.getenv("OLLAMA_EXTRACTION_TEMPERATURE", "0.0")))


def get_email_model() -> ChatOllama:
    """Return a slightly more creative model for outreach email drafting."""
    return _build_chat_model(float(os.getenv("OLLAMA_EMAIL_TEMPERATURE", "0.3")))


def get_chat_model() -> ChatOllama:
    """Backward-compatible alias for deterministic structured extraction."""
    return get_extraction_model()


def get_embeddings() -> OllamaEmbeddings:
    return OllamaEmbeddings(
        model=os.getenv("OLLAMA_EMBEDDING_MODEL", "nomic-embed-text"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
    )
