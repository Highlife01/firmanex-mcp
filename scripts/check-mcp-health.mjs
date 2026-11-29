#!/usr/bin/env node
import assert from "node:assert/strict";

const BASE_URL = (process.env.FIRMANEX_API_URL || "https://www.firmanex.com.tr").replace(/\/$/, "");
const MCP_URL = `${BASE_URL}/api/mcp`;

async function request(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(25000) });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON
  }
  return { status: res.status, headers: res.headers, text, json };
}

async function mcpPost(body, headers = {}) {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const text = await res.text();
  const contentType = res.headers.get("content-type") || "";
  let json = null;
  if (contentType.includes("text/event-stream")) {
    const dataLines = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    if (dataLines.length > 0) {
      json = JSON.parse(dataLines[dataLines.length - 1]);
    }
  } else {
    try {
      json = JSON.parse(text);
    } catch {
      // non-JSON
    }
  }
  return { status: res.status, headers: res.headers, contentType, text, json };
}

async function run() {
  console.log(`Checking FirmaNex MCP & Discovery health on ${BASE_URL}...`);

  // 1. Discovery, OAuth metadata, OpenAPI, Privacy & Docs
  for (const path of [
    "/.well-known/mcp.json",
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-authorization-server",
    "/openapi.json",
    "/api/openapi.json",
    "/llms.txt",
    "/llms-full.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/privacy",
    "/entegrasyon",
  ]) {
    const r = await request(`${BASE_URL}${path}`);
    assert.equal(r.status, 200, `Expected HTTP 200 for ${path}, got ${r.status}`);
  }
  const wkMcp = await request(`${BASE_URL}/.well-known/mcp.json`);
  assert.equal(wkMcp.json?.transport?.type, "streamable-http");
  assert.equal(wkMcp.json?.transport?.url, MCP_URL);
  assert.equal(wkMcp.json?.widgets?.length, 6);

  // 2. GET /api/mcp (JSON metadata & instant 405 on unsolicited GET SSE probe)
  const infoRes = await request(MCP_URL, { headers: { Accept: "application/json" } });
  assert.equal(infoRes.status, 200);
  assert.equal(infoRes.json?.transport, "streamable-http");
  assert.equal(infoRes.json?.tools?.length, 17);

  const sseProbeRes = await request(MCP_URL, { headers: { Accept: "text/event-stream" } });
  assert.equal(sseProbeRes.status, 405);
  assert.ok((sseProbeRes.headers.get("allow") || "").includes("POST"));

  // 3. Accept header negotiation (406 on explicit unsupported Accept)
  const notAcceptable = await mcpPost(
    { jsonrpc: "2.0", id: 1, method: "ping" },
    { Accept: "text/plain" },
  );
  assert.equal(notAcceptable.status, 406);

  // 4. Initialize, Protocol Negotiation, clientInfo & Session Management
  const init2025 = await mcpPost({
    jsonrpc: "2.0",
    id: 2,
    method: "initialize",
    params: {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "firmanex-ci-healthcheck", version: "1.0.0" },
    },
  });
  assert.equal(init2025.status, 200);
  assert.equal(init2025.json?.result?.protocolVersion, "2025-11-25");
  const sessionId = init2025.headers.get("mcp-session-id");
  assert.ok(sessionId, "Expected Mcp-Session-Id response header");

  const initFallback = await mcpPost({
    jsonrpc: "2.0",
    id: 3,
    method: "initialize",
    params: { protocolVersion: "2020-01-01", capabilities: {}, clientInfo: { name: "legacy", version: "0" } },
  });
  assert.equal(initFallback.json?.result?.protocolVersion, "2025-03-26");

  // notifications/initialized -> 202
  const initializedNotif = await mcpPost(
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { "Mcp-Session-Id": sessionId },
  );
  assert.equal(initializedNotif.status, 202);

  // 5. tools/list & complete annotation hints audit
  const toolsList = await mcpPost({ jsonrpc: "2.0", id: 4, method: "tools/list" }, { "Mcp-Session-Id": sessionId });
  const tools = toolsList.json?.result?.tools || [];
  assert.equal(tools.length, 17, `Expected 17 unified firma_* tools, got ${tools.length}`);
  for (const t of tools) {
    assert.ok(t.name.startsWith("firma_"), `${t.name} must use unified firma_* prefix`);
    assert.ok(typeof t.title === "string" && t.title.length >= 3, `${t.name} missing human-readable title`);
    assert.ok(t.annotations, `${t.name} missing annotations`);
    for (const flag of ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]) {
      assert.equal(typeof t.annotations[flag], "boolean", `${t.name}.${flag} must be boolean`);
    }
  }
  assert.ok(tools.some((t) => t.name === "firma_list_owned"), "firma_list_owned must be listed");
  const extractTool = tools.find((t) => t.name === "firma_extract_from_url");
  assert.equal(extractTool?.annotations?.openWorldHint, true);
  const updateTool = tools.find((t) => t.name === "firma_update_profile");
  assert.equal(updateTool?.annotations?.idempotentHint, true);
  assert.equal(updateTool?.annotations?.destructiveHint, false);

  // 6. resources/list & Skybridge widget check
  const resList = await mcpPost({ jsonrpc: "2.0", id: 5, method: "resources/list" }, { "Mcp-Session-Id": sessionId });
  assert.equal(resList.json?.result?.resources?.length, 10);
  const resRead = await mcpPost(
    { jsonrpc: "2.0", id: 6, method: "resources/read", params: { uri: "ui://widget/firmanex-register.html" } },
    { "Mcp-Session-Id": sessionId },
  );
  assert.equal(resRead.json?.result?.contents?.[0]?.mimeType, "text/html+skybridge");

  // 7. POST SSE response framing
  const ssePost = await mcpPost(
    { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "firma_list_categories", arguments: { limit: 3 } } },
    { "Mcp-Session-Id": sessionId, Accept: "text/event-stream" },
  );
  assert.ok(ssePost.contentType.includes("text/event-stream"));

  // 8. Structiva read-only + duplicate check + URL extract
  const dupRes = await mcpPost(
    {
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "firma_check_duplicate", arguments: { website: "https://www.structiva.com.tr" } },
    },
    { "Mcp-Session-Id": sessionId },
  );
  const dupJson = JSON.parse(dupRes.json.result.content[0].text);
  assert.equal(dupJson.isDuplicate, true);

  const extRes = await mcpPost(
    {
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "firma_extract_from_url", arguments: { website: "https://www.structiva.com.tr" } },
    },
    { "Mcp-Session-Id": sessionId },
  );
  const extJson = JSON.parse(extRes.json.result.content[0].text);
  assert.ok(extJson.name && extJson.domain === "structiva.com.tr");

  // 9. Security checks: SSRF & unauthorized update/delete rejection
  const ssrf = await mcpPost(
    {
      jsonrpc: "2.0",
      id: 10,
      method: "tools/call",
      params: { name: "firma_extract_from_url", arguments: { website: "http://127.0.0.1/admin" } },
    },
    { "Mcp-Session-Id": sessionId },
  );
  assert.ok(ssrf.json?.error || ssrf.json?.result?.isError);

  const unauthUpdate = await mcpPost(
    {
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: { name: "firma_update_profile", arguments: { slug: "structiva", tagline: "Unauthorized test" } },
    },
    { "Mcp-Session-Id": sessionId },
  );
  assert.ok(unauthUpdate.json?.error || unauthUpdate.json?.result?.isError);

  const unauthDelete = await mcpPost(
    {
      jsonrpc: "2.0",
      id: 12,
      method: "tools/call",
      params: { name: "firma_delete_company", arguments: { slug: "structiva" } },
    },
    { "Mcp-Session-Id": sessionId },
  );
  assert.ok(unauthDelete.json?.error || unauthDelete.json?.result?.isError);

  // 10. Session deletion -> 204 & reuse rejected -> 404
  const delRes = await fetch(MCP_URL, {
    method: "DELETE",
    headers: { "Mcp-Session-Id": sessionId },
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(delRes.status, 204);

  const reuseDeleted = await mcpPost(
    { jsonrpc: "2.0", id: 13, method: "ping" },
    { "Mcp-Session-Id": sessionId },
  );
  assert.equal(reuseDeleted.status, 404);

  console.log("ALL MCP HEALTH CHECKS PASSED (17 unified firma_* tools, 10 resources, session revocation, security & discovery OK).");
}

run().catch((err) => {
  console.error("MCP Health Check FAILED:", err);
  process.exit(1);
});
