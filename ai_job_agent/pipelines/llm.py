"""Shared Ollama model factories."""

import os

from langchain_ollama import ChatOllama, OllamaEmbeddings


def get_chat_model() -> ChatOllama:
    """Return a deterministic model configured for concise structured output."""
    return ChatOllama(
        model=os.getenv("OLLAMA_MODEL", "qwen3.5:4b"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0,
        # Qwen reasoning can consume a large amount of time and may leave the
        # structured response channel empty on some Ollama/model combinations.
        reasoning=False,
        num_predict=int(os.getenv("OLLAMA_NUM_PREDICT", "2048")),
    )


def get_embeddings() -> OllamaEmbeddings:
    return OllamaEmbeddings(
        model=os.getenv("OLLAMA_EMBEDDING_MODEL", "nomic-embed-text"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
    )
