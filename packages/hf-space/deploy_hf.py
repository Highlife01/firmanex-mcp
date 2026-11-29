"""One-step Hugging Face Space creator & uploader for FirmaNex Gradio MCP Server."""

from __future__ import annotations

import getpass
import os
from pathlib import Path
import sys
from typing import Any

SPACE_DIR = Path(__file__).resolve().parent
DEFAULT_REPO_ID = "highlife01/firmanexmcp"
UPLOAD_ALLOW_PATTERNS = [
    "README.md",
    "app.py",
    "mcp_client.py",
    "requirements.txt",
]


def publish_hf_space(
    repo_id: str = DEFAULT_REPO_ID,
    token: str | None = None,
    api_factory: Any = None,
) -> str:
    """Create (if needed) and upload the FirmaNex Gradio MCP Space to Hugging Face."""
    clean_repo = repo_id.strip() or DEFAULT_REPO_ID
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
        commit_message="Deploy FirmaNex Gradio MCP Server",
    )
    return f"https://huggingface.co/spaces/{clean_repo}"


if __name__ == "__main__":
    target_repo = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("FIRMANEX_HF_REPO", DEFAULT_REPO_ID)
    url = publish_hf_space(repo_id=target_repo)
    print(f"Space yayina alindi: {url}")
