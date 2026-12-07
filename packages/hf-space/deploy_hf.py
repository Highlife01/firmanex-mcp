"""One-step Hugging Face Space & Open Dataset publisher for FirmaNex."""

from __future__ import annotations

import getpass
import os
from pathlib import Path
import sys
from typing import Any

SPACE_DIR = Path(__file__).resolve().parent
DATASET_DIR = SPACE_DIR / "dataset"
DEFAULT_REPO_ID = "highlife01/firmanexmcp"
DEFAULT_DATASET_REPO_ID = "highlife01/firmanex-b2b-taxonomy"
UPLOAD_ALLOW_PATTERNS = [
    "README.md",
    "app.py",
    "mcp_client.py",
    "requirements.txt",
]
DATASET_ALLOW_PATTERNS = [
    "README.md",
    "*.jsonl",
]


def _resolve_hf_token(token: str | None = None) -> str:
    resolved_token = (
        token
        or os.environ.get("HF_TOKEN")
        or os.environ.get("HUGGINGFACE_HUB_TOKEN")
        or ""
    ).strip()
    if not resolved_token:
        resolved_token = getpass.getpass("Hugging Face Write Token (hf_...): ").strip()
    if not resolved_token:
        raise ValueError("Hugging Face Write Token gereklidir (https://huggingface.co/settings/tokens).")
    return resolved_token


def publish_hf_space(
    repo_id: str = DEFAULT_REPO_ID,
    token: str | None = None,
    api_factory: Any = None,
) -> str:
    """Create (if needed) and upload the FirmaNex Gradio MCP Space to Hugging Face."""
    clean_repo = repo_id.strip() or DEFAULT_REPO_ID
    resolved_token = _resolve_hf_token(token)

    if api_factory is None:
        from huggingface_hub import HfApi as _HfApi

        api_factory = _HfApi

    api = api_factory(token=resolved_token)
    api.create_repo(
        repo_id=clean_repo,
        repo_type="space",
        space_sdk="gradio",
        private=False,
        exist_ok=True,
    )
    api.upload_folder(
        folder_path=str(SPACE_DIR),
        repo_id=clean_repo,
        repo_type="space",
        allow_patterns=UPLOAD_ALLOW_PATTERNS,
        commit_message="Deploy FirmaNex Gradio MCP Server v0.3.4",
    )
    return f"https://huggingface.co/spaces/{clean_repo}"


def publish_hf_dataset(
    repo_id: str = DEFAULT_DATASET_REPO_ID,
    token: str | None = None,
    api_factory: Any = None,
    dataset_dir: Path = DATASET_DIR,
) -> str:
    """Create (if needed) and upload the official FirmaNex Open B2B Taxonomy Dataset to Hugging Face."""
    clean_repo = repo_id.strip() or DEFAULT_DATASET_REPO_ID
    resolved_token = _resolve_hf_token(token)
    if not dataset_dir.exists() or not (dataset_dir / "README.md").exists():
        raise FileNotFoundError(f"Dataset klasörü bulunamadı: {dataset_dir}")

    if api_factory is None:
        from huggingface_hub import HfApi as _HfApi

        api_factory = _HfApi

    api = api_factory(token=resolved_token)
    api.create_repo(
        repo_id=clean_repo,
        repo_type="dataset",
        private=False,
        exist_ok=True,
    )
    api.upload_folder(
        folder_path=str(dataset_dir),
        repo_id=clean_repo,
        repo_type="dataset",
        allow_patterns=DATASET_ALLOW_PATTERNS,
        commit_message="Publish FirmaNex Open Türkiye B2B NACE & OSB Taxonomy Dataset",
    )
    return f"https://huggingface.co/datasets/{clean_repo}"


if __name__ == "__main__":
    target_space = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("FIRMANEX_HF_REPO", DEFAULT_REPO_ID)
    target_dataset = (
        sys.argv[2]
        if len(sys.argv) > 2
        else os.environ.get("FIRMANEX_HF_DATASET_REPO", DEFAULT_DATASET_REPO_ID)
    )
    shared_token = _resolve_hf_token()
    space_url = publish_hf_space(repo_id=target_space, token=shared_token)
    print(f"Space yayina alindi: {space_url}")
    if DATASET_DIR.exists() and (DATASET_DIR / "README.md").exists():
        dataset_url = publish_hf_dataset(repo_id=target_dataset, token=shared_token)
        print(f"Acik veri seti yayina alindi: {dataset_url}")
