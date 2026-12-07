# FirmaNex MCP Server & Registry Configuration

Official public **MCP configuration, client manifests, and stdio MCP bridge** for **[FirmaNex (firmanex.com.tr)](https://www.firmanex.com.tr)** — Türkiye's AI-native B2B supplier discovery, company verification, automated profile registration, and approval-gated quote request (RFQ) platform.

> **Repository Policy ([AGENTS.md](AGENTS.md)):** This public repository intentionally contains **only MCP settings, MCP server bridge (`packages/mcp`), and directory/marketplace manifests**. Proprietary web application code (`firmanex.com.tr`) resides in a separate private repository.

- **Remote Streamable HTTP MCP Endpoint:** `https://www.firmanex.com.tr/api/mcp`
- **Official MCP Registry:** `io.github.Highlife01/firmanex`
- **MCP Discovery Card:** [firmanex.com.tr/.well-known/mcp.json](https://www.firmanex.com.tr/.well-known/mcp.json)
- **Integration Docs:** [firmanex.com.tr/entegrasyon](https://www.firmanex.com.tr/entegrasyon) · **Privacy:** [firmanex.com.tr/privacy](https://www.firmanex.com.tr/privacy) · **llms.txt:** [firmanex.com.tr/llms.txt](https://www.firmanex.com.tr/llms.txt)

---

## Quick Connect (Streamable HTTP & Stdio)

### 1. Cursor / Claude Desktop / Windsurf / Antigravity (`mcpServers`)

```json
{
  "mcpServers": {
    "firmanex": {
      "url": "https://www.firmanex.com.tr/api/mcp"
    }
  }
}
```

Stdio bridge via NPM (`firmanex-mcp`):
```json
{
  "mcpServers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "firmanex-mcp"],
      "env": {
        "FIRMANEX_API_URL": "https://www.firmanex.com.tr"
      }
    }
  }
}
```

### 2. Claude Code, Codex CLI & Gemini CLI

```bash
# Claude Code (Remote Streamable HTTP)
claude mcp add --transport http firmanex https://www.firmanex.com.tr/api/mcp

# OpenAI Codex CLI
codex mcp add firmanex --url https://www.firmanex.com.tr/api/mcp

# Gemini CLI Extension
gemini extensions install https://github.com/Highlife01/firmanex-mcp
```

---

## Repository Contents (MCP-Only)

- `packages/mcp` — Stdio MCP server package (`firmanex-mcp@0.3.4`) + Official MCP Registry `server.json`
- `packages/docker-mcp/server.yaml` — Docker MCP Catalog remote Streamable HTTP manifest
- `packages/hf-space` — Hugging Face Gradio MCP Space (`highlife01/firmanexmcp`) & Open Türkiye B2B Taxonomy Dataset (`highlife01/firmanex-b2b-taxonomy`)
- `.cursor-plugin/` & `.cursor/mcp.json` — Cursor Marketplace plugin & MCP config
- `.mcp.json` — Claude Code / MCP client remote config
- `gemini-extension.json` — Gemini CLI Extension manifest
- `smithery.yaml` · `glama.json` · `server.json` — Registry & ownership manifests
- `AGENTS.md` — Strict MCP-only repository rules

---

## Tools (17 Unified `firma_*` MCP Tools)

- **Search, Matching & Statistics:** `firma_search` (`mode`: `standard` | `ai` | `osb`), `firma_match`, `firma_compare`, `firma_get_statistics`
- **Automated Registration & Duplicate Guard:** `firma_check_duplicate`, `firma_extract_from_url`, `firma_register` (single, `draftOnly`, or `companies`[1..10] bulk)
- **Profile, Ownership & Verification:** `firma_list_owned`, `firma_get_profile` (`includeVerification`, `includeCategories`), `firma_verify_ownership`, `firma_update_profile`, `firma_delete_company`
- **Taxonomy & NACE Categories (TR/EN/AR):** `firma_list_categories` (`q`, `tree`, `categorySlugOrId`, `companyIdOrSlug`), `firma_suggest_categories`, `firma_propose_categories`
- **Approval-Gated B2B RFQ:** `firma_request_quote` (single `slug` or batch `slugs`[1..3], `userApproved: true`), `firma_get_quote_status`

## Resources (10 MCP Resources)

- JSON Catalogs (`application/json`): `firma://sectors`, `firma://categories`, `firma://business-types`, `firma://cities`
- OpenAI Apps SDK Skybridge Widgets (`text/html+skybridge`): `ui://widget/firmanex-search.html`, `ui://widget/firmanex-register.html`, `ui://widget/firmanex-profile.html`, `ui://widget/firmanex-compare.html`, `ui://widget/firmanex-quote.html`, `ui://widget/firmanex-verify.html`

---

## Machine-Readable Discovery & Security

- `https://www.firmanex.com.tr/.well-known/mcp.json` — MCP Server Card & Capabilities
- `https://www.firmanex.com.tr/.well-known/oauth-protected-resource` — RFC 9728 Protected Resource Metadata
- `https://www.firmanex.com.tr/.well-known/oauth-authorization-server` — RFC 8414 OAuth 2.1 + PKCE `S256` + RFC 7591 DCR
- `https://www.firmanex.com.tr/openapi.json` — OpenAPI 3.1 Specification
- `https://www.firmanex.com.tr/llms.txt` & `/llms-full.txt` — LLM Context Manifests
- `https://www.firmanex.com.tr/privacy` — Privacy Policy (KVKK & GDPR)

## License

MIT — see [LICENSE](LICENSE).
