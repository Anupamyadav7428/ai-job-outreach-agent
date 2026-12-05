import hashlib
from io import BytesIO

from django.test import SimpleTestCase

from .utils import calculate_file_hash


class CalculateFileHashTests(SimpleTestCase):
    def test_same_bytes_produce_same_hash_regardless_of_filename(self):
        first_upload = BytesIO(b"identical resume PDF bytes")
        second_upload = BytesIO(b"identical resume PDF bytes")

        self.assertEqual(
            calculate_file_hash(first_upload),
            calculate_file_hash(second_upload),
        )

    def test_different_bytes_produce_different_hashes(self):
        first_upload = BytesIO(b"resume version one")
        second_upload = BytesIO(b"resume version two")

        self.assertNotEqual(
            calculate_file_hash(first_upload),
            calculate_file_hash(second_upload),
        )

    def test_hash_matches_sha256_and_preserves_file_position(self):
        content = b"resume content"
        uploaded_file = BytesIO(content)
        uploaded_file.seek(4)

        actual_hash = calculate_file_hash(uploaded_file)

        self.assertEqual(actual_hash, hashlib.sha256(content).hexdigest())
        self.assertEqual(uploaded_file.tell(), 4)
