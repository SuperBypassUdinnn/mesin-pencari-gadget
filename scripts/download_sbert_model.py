"""Download the Sentence-BERT model into a flat local snapshot.

Hugging Face's default cache layout nests files under ``blobs/<sha256>`` and
``snapshots/<commit>/<filename>``. On Windows machines without long-path
support (``LongPathsEnabled=0``) those paths can exceed the 260-character
``MAX_PATH`` limit, so the download completes but the final copy fails with a
misleading ``FileNotFoundError``. Writing the snapshot with ``local_dir``
keeps the path short and lets ``SBERTEngine`` load the model from disk.

Usage:
    python scripts/download_sbert_model.py
    python scripts/download_sbert_model.py --target models/cache/sbert-model
"""

from __future__ import annotations

import argparse
import os
import sys

DEFAULT_REPO_ID = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
DEFAULT_TARGET = os.path.join("models", "cache", "sbert-model")
ALLOW_PATTERNS = [
    "*.json",
    "*.txt",
    "*.safetensors",
    "*.model",
    "1_Pooling/*",
    "README.md",
]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Download a flat Sentence-BERT snapshot for offline loading."
    )
    parser.add_argument("--repo-id", default=DEFAULT_REPO_ID)
    parser.add_argument("--target", default=DEFAULT_TARGET)
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS", "1")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

    try:
        from huggingface_hub import snapshot_download
    except ImportError:
        print(
            "huggingface_hub is not installed. "
            "Run: pip install -r backend/requirements.txt",
            file=sys.stderr,
        )
        return 1

    target = os.path.abspath(args.target)
    print(f"Repository: {args.repo_id}")
    print(f"Target    : {target}")
    print(f"Path length: {len(target)} characters")

    snapshot_download(
        repo_id=args.repo_id,
        local_dir=target,
        allow_patterns=ALLOW_PATTERNS,
    )
    print("Model ready. SBERTEngine will load the flat snapshot automatically.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
