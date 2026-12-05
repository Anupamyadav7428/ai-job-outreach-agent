"""Safe LangChain tracing and optional verbose local pipeline output."""

import logging
import pprint
import time
from uuid import uuid4

from django.conf import settings
from langchain_core.callbacks import BaseCallbackHandler

logger = logging.getLogger("ai_job_agent.pipeline")


def log_step_output(step: str, value) -> None:
    """Print intermediate values in local DEBUG mode for troubleshooting.

    These logs can contain personal resume/job-description data. Disable Django
    DEBUG or set PIPELINE_VERBOSE_OUTPUT=False to suppress the content dumps.
    """
    if not settings.DEBUG or not getattr(settings, "PIPELINE_VERBOSE_OUTPUT", True):
        return

    rendered = value if isinstance(value, str) else pprint.pformat(
        value, width=110, sort_dicts=False
    )
    logger.info(
        "\n%s\nSTEP OUTPUT: %s\n%s\n%s\n",
        "=" * 88,
        step,
        "-" * 88,
        rendered,
    )


class PipelineLogHandler(BaseCallbackHandler):
    """Log chain and model lifecycle events without logging prompt contents."""

    def __init__(self, trace_id: str, chain_name: str):
        self.trace_id = trace_id
        self.chain_name = chain_name
        self.started_at = {}

    def _start(self, run_id, label: str):
        self.started_at[str(run_id)] = time.perf_counter()
        logger.info("[%s] %s started", self.trace_id, label)

    def _finish(self, run_id, label: str, error=None):
        started = self.started_at.pop(str(run_id), None)
        elapsed = time.perf_counter() - started if started else 0
        if error is None:
            logger.info("[%s] %s finished in %.2fs", self.trace_id, label, elapsed)
        else:
            logger.error("[%s] %s failed after %.2fs: %s", self.trace_id, label, elapsed, error)

    def on_chain_start(self, serialized, inputs, *, run_id, **kwargs):
        name = (serialized or {}).get("name") or self.chain_name
        self._start(run_id, f"chain:{name}")

    def on_chain_end(self, outputs, *, run_id, **kwargs):
        self._finish(run_id, "chain")

    def on_chain_error(self, error, *, run_id, **kwargs):
        self._finish(run_id, "chain", error)

    def on_llm_start(self, serialized, prompts, *, run_id, **kwargs):
        model = (serialized or {}).get("kwargs", {}).get("model") or "LLM"
        self._start(run_id, f"llm:{model}")

    def on_chat_model_start(self, serialized, messages, *, run_id, **kwargs):
        model = (serialized or {}).get("kwargs", {}).get("model") or "ChatModel"
        self._start(run_id, f"chat_model:{model}")

    def on_llm_end(self, response, *, run_id, **kwargs):
        self._finish(run_id, "LLM")

    def on_llm_error(self, error, *, run_id, **kwargs):
        self._finish(run_id, "LLM", error)


def log_chain_graph(chain, chain_name: str, trace_id: str) -> None:
    """Render the actual LangChain runnable graph as ASCII when possible."""
    try:
        graph_text = chain.get_graph().draw_ascii()
    except Exception as exc:
        logger.warning(
            "[%s] Could not render the LangChain graph (%s). "
            "Install grandalf to enable graph rendering.",
            trace_id,
            exc,
        )
        graph_text = (
            " +-------------------+\n"
            " | ChatPromptTemplate |\n"
            " +---------+---------+\n"
            "           |\n"
            "           v\n"
            " +---------------------------+\n"
            " | ChatOllama (structured)   |\n"
            " +---------------------------+"
        )

    logger.info("\n[%s] LANGCHAIN GRAPH :: %s\n%s\n", trace_id, chain_name, graph_text)


def invoke_with_logs(chain, inputs: dict, chain_name: str):
    """Render the chain graph, invoke it, and log callback lifecycle events."""
    trace_id = uuid4().hex[:8]
    log_chain_graph(chain, chain_name, trace_id)
    callback = PipelineLogHandler(trace_id, chain_name)
    started = time.perf_counter()
    logger.info("[%s] Invoking %s", trace_id, chain_name)
    try:
        result = chain.invoke(inputs, config={"callbacks": [callback]})
    except Exception:
        logger.exception("[%s] %s failed", trace_id, chain_name)
        raise
    logger.info("[%s] %s completed in %.2fs", trace_id, chain_name, time.perf_counter() - started)
    log_step_output(
        f"{chain_name} result",
        result.model_dump(mode="json") if hasattr(result, "model_dump") else result,
    )
    return result


def invoke_structured_with_logs(prompt, schema, inputs: dict, chain_name: str, model=None):
    """Invoke Ollama structured output while retaining raw diagnostics.

    Extraction uses the deterministic model by default. Callers may supply a
    task-specific model, such as the slightly warmer email-generation model.
    include_raw=True keeps raw diagnostics when parsing fails.
    """
    from .llm import get_extraction_model

    selected_model = model or get_extraction_model()
    structured_model = selected_model.with_structured_output(
        schema,
        method="json_schema",
        include_raw=True,
    )
    result = invoke_with_logs(prompt | structured_model, inputs, chain_name)

    parsed = result.get("parsed") if isinstance(result, dict) else None
    if parsed is None:
        raw = result.get("raw") if isinstance(result, dict) else None
        raw_content = getattr(raw, "content", None)
        additional_kwargs = getattr(raw, "additional_kwargs", {}) or {}
        tool_calls = getattr(raw, "tool_calls", None)
        parsing_error = result.get("parsing_error") if isinstance(result, dict) else None
        logger.error(
            "[%s] Structured output was empty or invalid. content_length=%s "
            "tool_call_count=%s additional_kwargs_keys=%s parsing_error=%r",
            chain_name,
            len(raw_content) if isinstance(raw_content, str) else "non-text",
            len(tool_calls or []),
            list(additional_kwargs.keys()),
            parsing_error,
        )
        raise ValueError(
            f"Ollama could not produce a valid {schema.__name__} response. "
            "Check the model output diagnostics above and verify the Ollama model."
        )

    return parsed
