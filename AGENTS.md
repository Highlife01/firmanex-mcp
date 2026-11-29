# AGENTS.md — FirmaNex Public MCP Repository Rules

## Strict Scope Rule (MCP Configurations & Manifests Only)
- This repository (`Highlife01/firmanex-mcp`) is **strictly limited to public MCP client configurations, MCP server bridge (`packages/mcp`), and MCP registry/directory manifests**.
- **NEVER commit or copy** main website source code (`apps/web`), database schemas, admin automation, CLI binaries, VS Code IDE extensions, deployment scripts, or environment secrets into this repository.
- Main application code lives separately in the private repository `Highlife01/firmanex`.
- Live remote Streamable HTTP MCP server URL: `https://www.firmanex.com.tr/api/mcp`.
- Keep all tool annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`), tool titles, and `server.json` versions in sync with the live server (`0.3.3`).
