"""Utilities for resume file identity and content hashing."""

import hashlib


def calculate_file_hash(file_obj) -> str:
    """Return the SHA-256 hash of a file without changing its read position."""
    original_position = file_obj.tell() if hasattr(file_obj, "tell") else 0
    digest = hashlib.sha256()

    try:
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)

        while True:
            block = file_obj.read(1024 * 1024)
            if not block:
                break
            digest.update(block)
    finally:
        if hasattr(file_obj, "seek"):
            file_obj.seek(original_position)

    return digest.hexdigest()
