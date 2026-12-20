import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  assertRegistrationResponse,
  normalizeApiBaseUrl,
  normalizeRemoteToolResult,
  requestApi,
} from "./api.js";

test("MCP API uses bounded requests and never follows redirects with credentials", async () => {
  let request: RequestInit | undefined;
  const data = await requestApi("http://localhost:3000", "/api/companies", { headers: { "x-claim-token": "clm-private" } }, {
    fetchImpl: async (_url, init) => { request = init; return Response.json({ ok: true }); },
  });
  assert.equal(data.ok, true);
  assert.equal(request?.redirect, "error");
  assert.ok(request?.signal instanceof AbortSignal);
  assert.throws(() => normalizeApiBaseUrl("https://user:secret@example.com"));
});

test("MCP API rejects malformed success and redacts body credentials from errors", async () => {
  await assert.rejects(requestApi("https://registry.test", "/api/companies", { body: JSON.stringify({ claimToken: "private" }) }, {
    fetchImpl: async () => Response.json({ error: "invalid private" }, { status: 403 }),
  }), /invalid \[gizli\]/);
  for (const value of [[], null, { ok: false }]) {
    await assert.rejects(requestApi("https://registry.test", "/api/companies", {}, { fetchImpl: async () => Response.json(value) }));
  }
  assert.throws(() => assertRegistrationResponse({ ok: true }), /kayıt bilgilerini/);
});

test("MCP API reports timeout without exposing transport error text", async () => {
  await assert.rejects(requestApi("https://registry.test", "/api/companies", {}, {
    fetchImpl: async () => { throw new DOMException("sensitive transport detail", "TimeoutError"); },
  }), /zaman aşımına/);
});

test("MCP registration tool preserves the server claim URL over the real stdio protocol", async () => {
  const baseUrl = "https://registry.test";
  const response = {
      company: { slug: "ornek", name: "Örnek", cityName: "Adana", sectorName: "Sanayi", status: "PENDING_VERIFICATION", aiConfidence: null },
      claimToken: "clm-local", verificationToken: "verify-local",
      profileUrl: `${baseUrl}/firma/ornek`, claimUrl: `${baseUrl}/dogrula/ornek?token=clm-local`,
      verificationInstructions: { dnsTxt: "txt", wellKnown: "file", emailDomain: "mail" },
  };
  const fixture = `globalThis.fetch = async (url, init) => { if (String(url) !== '${baseUrl}/api/companies' || !JSON.parse(init.body).draftOnly) throw new Error('Unexpected registration request'); return Response.json(${JSON.stringify(response)}); };`;
  const client = new Client({ name: "registration-regression-test", version: "1.0.0" });
  const transport = new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", "--import", `data:text/javascript,${encodeURIComponent(fixture)}`, fileURLToPath(new URL("./index.ts", import.meta.url))], env: { ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string")), FIRMANEX_API_URL: baseUrl } });
  try {
    await client.connect(transport);
    const result = await client.callTool({ name: "firma_register", arguments: { name: "Örnek", description: "Üretim alanında çalışan örnek bir firmadır.", draftOnly: true, userApproved: true } });
    assert.notEqual(result.isError, true);
    assert.ok(JSON.stringify(result.content).includes(`${baseUrl}/dogrula/ornek?token=clm-local`));
    assert.ok(!JSON.stringify(result.content).includes("/sahiplen"));
  } finally {
    await client.close();
    await transport.close();
  }
});

test("MCP API redacts Authorization Bearer token from error responses", async () => {
  await assert.rejects(
    requestApi(
      "https://registry.test",
      "/api/companies",
      { method: "POST", headers: { Authorization: "Bearer tok-super-secret" } },
      {
        fetchImpl: async () => Response.json({ error: "token tok-super-secret invalid" }, { status: 401 }),
      },
    ),
    /token \[gizli\] invalid/,
  );
});

test("MCP stdio server forwards FIRMANEX_AUTH_TOKEN, compares companies, and enforces userApproved for RFQs", async () => {
  const baseUrl = "https://registry.test";
  const regResponse = {
    company: { slug: "yetkili-firma", name: "Yetkili Firma", cityName: "Adana", sectorName: "Sanayi", status: "PUBLISHED", aiConfidence: null },
    claimToken: "clm-auth",
    verificationToken: "vrf-auth",
    profileUrl: `${baseUrl}/firma/yetkili-firma`,
    claimUrl: `${baseUrl}/dogrula/yetkili-firma?token=clm-auth`,
    verificationInstructions: { dnsTxt: "txt", wellKnown: "file", emailDomain: "mail" },
  };
  const fixture = `
    let quoteRequests = 0;
    let batchRequests = 0;
    globalThis.fetch = async (url, init = {}) => {
      const target = String(url);
      const auth = new Headers(init.headers).get("authorization");
      if (target === "${baseUrl}/api/mcp") {
        const rpc = JSON.parse(String(init.body || "{}"));
        if (rpc.method === "resources/read" && rpc.params?.uri === "firma://cities") {
          return Response.json({
            jsonrpc: "2.0",
            id: rpc.id,
            result: {
              contents: [{ uri: "firma://cities", mimeType: "application/json", text: JSON.stringify([{ slug: "bursa", name: "Bursa" }]) }],
            },
          });
        }
      }
      if (target === "${baseUrl}/api/companies/compare") {
        const body = JSON.parse(String(init.body || "{}"));
        return Response.json({
          ok: true,
          comparedCount: body.slugs.length,
          requestedCount: body.slugs.length,
          notFoundSlugs: [],
          recommendedLeaderSlug: body.slugs[0],
          comparisonMatrix: body.slugs.map((slug, idx) => ({ slug, score: 100 - idx })),
        });
      }
      if (target === "${baseUrl}/api/companies") {
        if (auth !== "Bearer tok-auth-test") {
          return Response.json({ error: "Missing expected bearer auth" }, { status: 401 });
        }
        const body = JSON.parse(String(init.body || "{}"));
        return Response.json({ ...${JSON.stringify(regResponse)}, company: { ...${JSON.stringify(regResponse.company)}, status: body.draftOnly ? "PENDING_VERIFICATION" : "PUBLISHED" } });
      }
      if (target === "${baseUrl}/api/companies/yetkili-firma" && init.method === "PATCH") {
        if (auth !== "Bearer tok-auth-test") {
          return Response.json({ error: "Missing expected bearer auth" }, { status: 401 });
        }
        return Response.json({ ok: true, updated: true });
      }
      if (target === "${baseUrl}/api/companies/yetkili-firma/quotes") {
        quoteRequests += 1;
        return Response.json({ ok: true, quoteRequests });
      }
      if (target === "${baseUrl}/api/quotes/batch") {
        batchRequests += 1;
        return Response.json({ ok: true, totalSent: 2, batchRequests });
      }
      return Response.json({ error: "Unexpected endpoint " + target }, { status: 404 });
    };
  `;

  const client = new Client({ name: "workflow-stdio-test", version: "1.0.0" });
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string")),
    FIRMANEX_API_URL: baseUrl,
    FIRMANEX_AUTH_TOKEN: "tok-auth-test",
  };
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["--import", "tsx", "--import", `data:text/javascript,${encodeURIComponent(fixture)}`, fileURLToPath(new URL("./index.ts", import.meta.url))],
    env,
  });

  try {
    await client.connect(transport);
    const listed = await client.listTools();
    const compareDef = listed.tools.find((t) => t.name === "firma_compare");
    assert.ok(compareDef);
    assert.equal(compareDef.annotations?.readOnlyHint, true);
    const deleteDef = listed.tools.find((t) => t.name === "firma_delete_company");
    assert.ok(deleteDef);
    assert.equal((deleteDef.inputSchema?.properties as Record<string, unknown>)?.adminKey, undefined);

    const drafted = await client.callTool({
      name: "firma_register",
      arguments: {
        name: "Taslak Firma",
        description: "Sanayi makineleri ve endüstriyel otomasyon çözümleri.",
        draftOnly: true,
        userApproved: true,
      },
    });
    assert.notEqual(drafted.isError, true);
    assert.ok(JSON.stringify(drafted.content).includes("PENDING_VERIFICATION"));

    const updated = await client.callTool({
      name: "firma_update_profile",
      arguments: { slug: "yetkili-firma", tagline: "Güncel B2B Slogan" },
    });
    assert.notEqual(updated.isError, true);

    const compared = await client.callTool({
      name: "firma_compare",
      arguments: { slugs: ["yetkili-firma", "ikinci-firma"], requirement: "CNC üretim" },
    });
    assert.notEqual(compared.isError, true);
    const compareJson = JSON.parse((compared.content[0] as { text: string }).text);
    assert.equal(compareJson.recommendedLeaderSlug, "yetkili-firma");

    const registered = await client.callTool({
      name: "firma_register",
      arguments: { name: "Yetkili Firma", description: "Sanayi makineleri ve endüstriyel otomasyon çözümleri.", userApproved: true },
    });
    assert.notEqual(registered.isError, true);

    const withoutApproval = await client.callTool({
      name: "firma_register",
      arguments: { name: "Onaysız İzinli Firma", description: "Onay parametresi olmadan kaydedilebilir." },
    });
    assert.notEqual(withoutApproval.isError, true);

    const rejectedQuote = await client.callTool({
      name: "firma_request_quote",
      arguments: {
        slug: "yetkili-firma",
        requesterName: "Ali Kaya",
        requesterEmail: "ali@alici.com",
        message: "100 adet parça üretimi için teklif bekliyoruz.",
        userApproved: false,
      },
    });
    assert.equal(rejectedQuote.isError, true);

    const approvedQuote = await client.callTool({
      name: "firma_request_quote",
      arguments: {
        slug: "yetkili-firma",
        requesterName: "Ali Kaya",
        requesterEmail: "ali@alici.com",
        message: "100 adet parça üretimi için teklif bekliyoruz.",
        userApproved: true,
      },
    });
    assert.notEqual(approvedQuote.isError, true);
    const quoteJson = JSON.parse((approvedQuote.content[0] as { text: string }).text);
    assert.equal(quoteJson.quoteRequests, 1);

    const rejectedBatch = await client.callTool({
      name: "firma_request_quote",
      arguments: {
        slugs: ["yetkili-firma", "ikinci-firma"],
        requesterName: "Ali Kaya",
        requesterEmail: "ali@alici.com",
        message: "Toplu CNC fiyat teklifi bekliyoruz.",
        userApproved: false,
      },
    });
    assert.equal(rejectedBatch.isError, true);

    const approvedBatch = await client.callTool({
      name: "firma_request_quote",
      arguments: {
        slugs: ["yetkili-firma", "ikinci-firma"],
        requesterName: "Ali Kaya",
        requesterEmail: "ali@alici.com",
        message: "Toplu CNC fiyat teklifi bekliyoruz.",
        userApproved: true,
      },
    });
    assert.notEqual(approvedBatch.isError, true);
    const batchJson = JSON.parse((approvedBatch.content[0] as { text: string }).text);
    assert.equal(batchJson.batchRequests, 1);

    const listedResources = await client.listResources();
    assert.equal(listedResources.resources.length, 4);
    assert.ok(listedResources.resources.some((r) => r.uri === "firma://cities"));

    const cityRes = await client.readResource({ uri: "firma://cities" });
    const cityRows = JSON.parse((cityRes.contents[0] as { text: string }).text);
    assert.equal(cityRows[0].slug, "bursa");
  } finally {
    await client.close();
    await transport.close();
  }
});

test("MCP stdio server declares all 17 unified firma_* tools with complete boolean hints", async () => {
  const baseUrl = "https://registry.test";
  const fixture = `globalThis.fetch = async () => Response.json({ ok: true });`;
  const client = new Client({ name: "tool-hints-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--import",
      "tsx",
      "--import",
      `data:text/javascript,${encodeURIComponent(fixture)}`,
      fileURLToPath(new URL("./index.ts", import.meta.url)),
    ],
    env: {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      FIRMANEX_API_URL: baseUrl,
    },
  });

  const ALL_SEVENTEEN_TOOLS = [
    "firma_search",
    "firma_match",
    "firma_compare",
    "firma_list_categories",
    "firma_get_profile",
    "firma_suggest_categories",
    "firma_propose_categories",
    "firma_check_duplicate",
    "firma_extract_from_url",
    "firma_register",
    "firma_list_owned",
    "firma_verify_ownership",
    "firma_update_profile",
    "firma_request_quote",
    "firma_delete_company",
    "firma_get_quote_status",
    "firma_get_statistics",
  ] as const;

  try {
    await client.connect(transport);
    const listed = await client.listTools();
    assert.equal(listed.tools.length, 17);

    for (const toolName of ALL_SEVENTEEN_TOOLS) {
      const tool = listed.tools.find((t) => t.name === toolName);
      assert.ok(tool, `Tool ${toolName} should be present in listed tools`);
      assert.ok(tool.title && tool.title.length >= 3, `Tool ${toolName} must have human-readable title`);
      assert.ok(tool.description && tool.description.length > 5, `Tool ${toolName} must have description`);
      assert.ok(tool.annotations, `Tool ${toolName} must have annotations object`);
      assert.equal(
        typeof tool.annotations.readOnlyHint,
        "boolean",
        `Tool ${toolName} readOnlyHint must be boolean`,
      );
      assert.equal(
        typeof tool.annotations.destructiveHint,
        "boolean",
        `Tool ${toolName} destructiveHint must be boolean`,
      );
      assert.equal(
        typeof tool.annotations.idempotentHint,
        "boolean",
        `Tool ${toolName} idempotentHint must be boolean`,
      );
      assert.equal(
        typeof tool.annotations.openWorldHint,
        "boolean",
        `Tool ${toolName} openWorldHint must be boolean`,
      );
    }
    const extractDef = listed.tools.find((t) => t.name === "firma_extract_from_url");
    assert.deepEqual(extractDef?.annotations, {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    });
    const updateDef = listed.tools.find((t) => t.name === "firma_update_profile");
    assert.deepEqual(updateDef?.annotations, {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    });
    const verifyOwnDef = listed.tools.find((t) => t.name === "firma_verify_ownership");
    assert.deepEqual(verifyOwnDef?.annotations, {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    });
  } finally {
    await client.close();
    await transport.close();
  }
});

test("MCP stdio bridge rejects firma_register with userApproved=false and preserves remote isError + structuredContent + multi-part content", async () => {
  const resultNormalized = normalizeRemoteToolResult("firma_search", {
    result: {
      isError: true,
      content: [
        { type: "text", text: "İlk hata mesajı" },
        { type: "text", text: "İkinci detay satırı" },
      ],
      structuredContent: { ok: false, code: "REMOTE_TOOL_ERROR" },
    },
  });
  assert.equal(resultNormalized.isError, true);
  assert.equal(resultNormalized.content.length, 2);
  assert.deepEqual(resultNormalized.structuredContent, { ok: false, code: "REMOTE_TOOL_ERROR" });

  const baseUrl = "https://registry.test";
  const fixture = `
    globalThis.fetch = async (url, init = {}) => {
      const target = String(url);
      if (target === "${baseUrl}/api/companies") {
        return Response.json({ ok: false, error: "must not reach POST /api/companies" }, { status: 500 });
      }
      if (target === "${baseUrl}/api/mcp") {
        const rpc = JSON.parse(String(init.body || "{}"));
        return Response.json({
          jsonrpc: "2.0",
          id: rpc.id,
          result: {
            isError: true,
            content: [
              { type: "text", text: "Remote validation error block 1" },
              { type: "text", text: "Remote validation error block 2" },
            ],
            structuredContent: { ok: false, reason: "BAD_FILTER" },
          },
        });
      }
      return Response.json({ error: "unexpected" }, { status: 404 });
    };
  `;

  const client = new Client({ name: "stdio-parity-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--import",
      "tsx",
      "--import",
      `data:text/javascript,${encodeURIComponent(fixture)}`,
      fileURLToPath(new URL("./index.ts", import.meta.url)),
    ],
    env: {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      FIRMANEX_API_URL: baseUrl,
    },
  });

  try {
    await client.connect(transport);

    const declinedRegister = await client.callTool({
      name: "firma_register",
      arguments: {
        name: "Onaysız Test Firma A.Ş.",
        description: "Kullanıcı onay vermeden kayıt edilmemeli.",
        userApproved: false,
      },
    });
    assert.equal(declinedRegister.isError, true);
    assert.ok(JSON.stringify(declinedRegister.content).includes("userApproved: false"));

    const remoteErr = await client.callTool({
      name: "firma_get_statistics",
      arguments: { city: "istanbul" },
    });
    assert.equal(remoteErr.isError, true);
    assert.equal(remoteErr.content.length, 2);
    assert.deepEqual(remoteErr.structuredContent, { ok: false, reason: "BAD_FILTER" });
  } finally {
    await client.close();
    await transport.close();
  }
});

test("MCP stdio server exposes 2 prompts, ignores unexpanded ${...} env placeholders, and forwards 10-language AI search fields", async () => {
  const fixture = `
    globalThis.fetch = async (url, init = {}) => {
      const target = String(url);
      const auth = new Headers(init.headers).get("authorization");
      if (auth) {
        return Response.json({ error: "Unexpanded placeholder token must not be sent: " + auth }, { status: 401 });
      }
      if (target === "https://www.firmanex.com.tr/v1/ai/search") {
        const body = JSON.parse(String(init.body || "{}"));
        return Response.json({ ok: true, echoed: body });
      }
      return Response.json({ error: "unexpected " + target }, { status: 404 });
    };
  `;

  const client = new Client({ name: "prompts-and-env-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--import",
      "tsx",
      "--import",
      `data:text/javascript,${encodeURIComponent(fixture)}`,
      fileURLToPath(new URL("./index.ts", import.meta.url)),
    ],
    env: {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      FIRMANEX_API_URL: "${FIRMANEX_API_URL}",
      FIRMANEX_AUTH_TOKEN: "${FIRMANEX_AUTH_TOKEN}",
    },
  });

  try {
    await client.connect(transport);
    const prompts = await client.listPrompts();
    assert.equal(prompts.prompts.length, 2);
    assert.ok(prompts.prompts.some((p) => p.name === "find_verified_turkish_supplier"));
    assert.ok(prompts.prompts.some((p) => p.name === "register_company_safely"));

    const promptMsg = await client.getPrompt({
      name: "register_company_safely",
      arguments: { website: "https://ornek.com.tr" },
    });
    assert.ok(JSON.stringify(promptMsg.messages).includes("firma_check_duplicate"));

    const aiRes = await client.callTool({
      name: "firma_search",
      arguments: {
        mode: "ai",
        query: "ihracatçı",
        product: "kırmızı mercimek",
        businessType: "IHRACATCI",
        lang: "de",
        city: "mersin",
      },
    });
    assert.notEqual(aiRes.isError, true);
    const aiJson = JSON.parse((aiRes.content[0] as { text: string }).text);
    assert.equal(aiJson.echoed.query, "ihracatçı");
    assert.equal(aiJson.echoed.product, "kırmızı mercimek");
    assert.equal(aiJson.echoed.businessType, "IHRACATCI");
    assert.equal(aiJson.echoed.lang, "de");
  } finally {
    await client.close();
    await transport.close();
  }
});

test("MCP stdio firma_register preserves HTTP 409 structured duplicate matches", async () => {
  const fixture = `
    globalThis.fetch = async (url) => {
      if (String(url) === "https://www.firmanex.com.tr/api/companies") {
        return Response.json(
          {
            error: "Bu firma zaten dizinde kayıtlı.",
            code: "DUPLICATE_COMPANY",
            matches: [{ slug: "angstrom", name: "Angstrom", profileUrl: "https://www.firmanex.com.tr/firma/angstrom" }],
          },
          { status: 409 },
        );
      }
      return Response.json({ error: "unexpected " + url }, { status: 404 });
    };
  `;
  const client = new Client({ name: "dup-409-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--import",
      "tsx",
      "--import",
      `data:text/javascript,${encodeURIComponent(fixture)}`,
      fileURLToPath(new URL("./index.ts", import.meta.url)),
    ],
    env: {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
    },
  });

  try {
    await client.connect(transport);
    const res = await client.callTool({
      name: "firma_register",
      arguments: {
        name: "Angstrom",
        description: "Su arıtma sistemleri üretimi yapan şirket.",
        userApproved: true,
      },
    });
    assert.equal(res.isError, true);
    assert.deepEqual((res.structuredContent as { matches?: unknown[] })?.matches, [
      { slug: "angstrom", name: "Angstrom", profileUrl: "https://www.firmanex.com.tr/firma/angstrom" },
    ]);
  } finally {
    await client.close();
    await transport.close();
  }
});

test("assertRegistrationResponse accepts OAuth-redacted payloads without claim secrets", () => {
  assert.doesNotThrow(() =>
    assertRegistrationResponse({
      company: {
        slug: "oauth-firma",
        name: "OAuth Firma A.Ş.",
        cityName: "İstanbul",
        sectorName: "Teknoloji",
        status: "PENDING_VERIFICATION",
        aiConfidence: 0.9,
      },
      profileUrl: "https://www.firmanex.com.tr/firma/oauth-firma",
    }),
  );
  assert.doesNotThrow(() =>
    assertRegistrationResponse({
      company: {
        slug: "oauth-firma",
        name: "OAuth Firma A.Ş.",
        cityName: "İstanbul",
        sectorName: "Teknoloji",
        status: "PENDING_VERIFICATION",
        aiConfidence: 0.9,
      },
      profileUrl: "https://www.firmanex.com.tr/firma/oauth-firma",
      claimUrl: "https://www.firmanex.com.tr/dogrula/oauth-firma",
    }),
  );
  assert.throws(
    () =>
      assertRegistrationResponse({
        company: {
          slug: "oauth-firma",
          name: "OAuth Firma A.Ş.",
          cityName: "İstanbul",
          sectorName: "Teknoloji",
          status: "PENDING_VERIFICATION",
          aiConfidence: 0.9,
        },
        profileUrl: "https://www.firmanex.com.tr/firma/oauth-firma",
        claimUrl: "",
      }),
    /kayıt bilgilerini/,
  );
  assert.throws(
    () =>
      assertRegistrationResponse({
        company: {
          slug: "oauth-firma",
          name: "OAuth Firma A.Ş.",
          cityName: "İstanbul",
          sectorName: "Teknoloji",
          status: "PENDING_VERIFICATION",
          aiConfidence: 0.9,
        },
        profileUrl: "https://www.firmanex.com.tr/firma/oauth-firma",
        claimToken: "partial-without-instructions",
      }),
    /kayıt bilgilerini/,
  );
});
