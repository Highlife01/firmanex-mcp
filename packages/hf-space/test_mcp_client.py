"""Unit tests for FirmaNex Hugging Face MCP Space metadata and tool client."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import unittest

SPACE_DIR = Path(__file__).resolve().parent
if str(SPACE_DIR) not in sys.path:
    sys.path.insert(0, str(SPACE_DIR))

import mcp_client
import deploy_hf


class _FakeResponse:
    def __init__(self, status: int, body: dict):
        self.status = status
        self._raw = json.dumps(body).encode("utf-8")

    def read(self) -> bytes:
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class HuggingFaceSpaceTests(unittest.TestCase):
    def test_readme_contains_valid_hf_mcp_frontmatter(self) -> None:
        readme = (SPACE_DIR / "README.md").read_text(encoding="utf-8")
        self.assertTrue(readme.startswith("---\n"))
        self.assertIn("sdk: gradio", readme)
        self.assertIn("app_file: app.py", readme)
        self.assertIn("  - mcp-server", readme)

    def test_call_firmanex_mcp_unwraps_tool_json_text(self) -> None:
        captured: dict[str, object] = {}

        def fake_opener(req, timeout=0):
            captured["url"] = req.full_url
            captured["timeout"] = timeout
            captured["body"] = json.loads(req.data.decode("utf-8"))
            return _FakeResponse(
                200,
                {
                    "jsonrpc": "2.0",
                    "id": "hf-space-firma_search",
                    "result": {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps({"total": 2, "items": [{"slug": "flormar"}]}),
                            }
                        ]
                    },
                },
            )

        out = mcp_client.call_firmanex_mcp(
            "firma_search",
            {"mode": "osb", "osb": "gebze-osb", "q": "", "verifiedOnly": True},
            api_url="https://www.firmanex.com.tr",
            opener=fake_opener,
        )
        parsed = json.loads(out)
        self.assertEqual(parsed["total"], 2)
        self.assertEqual(parsed["items"][0]["slug"], "flormar")
        self.assertEqual(captured["url"], "https://www.firmanex.com.tr/api/mcp")
        body = captured["body"]
        assert isinstance(body, dict)
        self.assertEqual(body["params"]["name"], "firma_search")
        self.assertEqual(body["params"]["arguments"]["mode"], "osb")
        self.assertNotIn("q", body["params"]["arguments"])

    def test_compare_and_match_input_validation(self) -> None:
        with self.assertRaises(ValueError):
            mcp_client.compare_suppliers("tek-firma")
        with self.assertRaises(ValueError):
            mcp_client.match_suppliers_ai("abc")

    def test_publish_hf_space_creates_gradio_space_and_uploads_only_space_files(self) -> None:
        calls: list[tuple[str, dict[str, object]]] = []

        class FakeHfApi:
            def __init__(self, token: str):
                calls.append(("init", {"token": token}))

            def create_repo(self, **kwargs):
                calls.append(("create_repo", kwargs))

            def upload_folder(self, **kwargs):
                calls.append(("upload_folder", kwargs))

        url = deploy_hf.publish_hf_space(
            repo_id="highlife01/firmanexmcp",
            token="hf_test_token_123",
            api_factory=FakeHfApi,
        )
        self.assertEqual(url, "https://huggingface.co/spaces/highlife01/firmanexmcp")
        app_src = (SPACE_DIR / "app.py").read_text(encoding="utf-8")
        self.assertIn("check_firmanex_runtime", app_src)
        self.assertNotIn("@spaces.GPU", app_src)
        self.assertIn("check_company_duplicate", app_src)
        self.assertIn("extract_company_from_url", app_src)
        self.assertIn("list_company_categories", app_src)
        self.assertIn('gr.Textbox(value="", label="Optional Sector Filter"', app_src)
        self.assertEqual(calls[1][0], "create_repo")
        self.assertEqual(calls[1][1]["space_sdk"], "gradio")
        self.assertEqual(calls[1][1]["repo_type"], "space")
        self.assertEqual(calls[2][0], "upload_folder")
        self.assertEqual(
            calls[2][1]["allow_patterns"],
            ["README.md", "app.py", "mcp_client.py", "requirements.txt"],
        )

    def test_publish_hf_dataset_uploads_open_b2b_taxonomy_dataset(self) -> None:
        calls: list[tuple[str, dict[str, object]]] = []

        class FakeHfApi:
            def __init__(self, token: str):
                calls.append(("init", {"token": token}))

            def create_repo(self, **kwargs):
                calls.append(("create_repo", kwargs))

            def upload_folder(self, **kwargs):
                calls.append(("upload_folder", kwargs))

        ds_dir = SPACE_DIR / "dataset"
        self.assertTrue((ds_dir / "README.md").exists())
        self.assertTrue((ds_dir / "categories.jsonl").exists())
        self.assertTrue((ds_dir / "business_types.jsonl").exists())
        self.assertTrue((ds_dir / "provinces_and_osb.jsonl").exists())

        url = deploy_hf.publish_hf_dataset(
            repo_id="highlife01/firmanex-b2b-taxonomy",
            token="hf_test_token_123",
            api_factory=FakeHfApi,
            dataset_dir=ds_dir,
        )
        self.assertEqual(url, "https://huggingface.co/datasets/highlife01/firmanex-b2b-taxonomy")
        self.assertEqual(calls[1][0], "create_repo")
        self.assertEqual(calls[1][1]["repo_type"], "dataset")
        self.assertEqual(calls[2][0], "upload_folder")
        self.assertEqual(calls[2][1]["allow_patterns"], ["README.md", "*.jsonl"])

    def test_new_discovery_and_extraction_wrappers(self) -> None:
        with self.assertRaises(ValueError):
            mcp_client.check_company_duplicate()
        with self.assertRaises(ValueError):
            mcp_client.extract_company_from_url("")

        captured: list[tuple[str, dict]] = []

        def fake_call(tool_name, arguments=None, **_kwargs):
            captured.append((tool_name, arguments or {}))
            return json.dumps({"ok": True, "tool": tool_name})

        original = mcp_client.call_firmanex_mcp
        mcp_client.call_firmanex_mcp = fake_call
        try:
            mcp_client.check_company_duplicate(website="https://www.structiva.com.tr")
            mcp_client.extract_company_from_url("https://www.structiva.com.tr")
            mcp_client.list_company_categories(lang="en", depth=1, include_counts=True, limit=25)
            mcp_client.search_companies_directory(q="structiva", city="adana", lang="de")
            mcp_client.match_suppliers_ai("Bursa cnc fason imalat", city="bursa", lang="fr")
            mcp_client.get_company_profile("structiva", lang="ru")
        finally:
            mcp_client.call_firmanex_mcp = original

        self.assertEqual(
            [name for name, _ in captured],
            [
                "firma_check_duplicate",
                "firma_extract_from_url",
                "firma_list_categories",
                "firma_search",
                "firma_match",
                "firma_get_profile",
            ],
        )
        self.assertEqual(captured[3][1]["lang"], "de")
        self.assertEqual(captured[4][1]["lang"], "fr")
        self.assertEqual(captured[5][1]["lang"], "ru")


if __name__ == "__main__":
    unittest.main()
