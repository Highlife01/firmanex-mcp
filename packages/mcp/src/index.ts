#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  FirmaNexApiError,
  assertFirmaRegisterApproval,
  assertRegistrationResponse,
  normalizeRemoteToolResult,
  requestApi,
} from "./api.js";
import { resolveStoredMcpAuthToken } from "./oauth-store.js";

function cleanEnvValue(raw: string | undefined): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || /^\$\{[^}]*\}$/.test(trimmed)) return undefined;
  return trimmed;
}

const API_URL = (
  cleanEnvValue(process.env.FIRMANEX_API_URL) ||
  cleanEnvValue(process.env.FIRMAAI_API_URL) ||
  "https://www.firmanex.com.tr"
).replace(/\/$/, "");

async function callApi(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const authToken =
    cleanEnvValue(process.env.FIRMANEX_AUTH_TOKEN) ||
    (await resolveStoredMcpAuthToken(API_URL));
  if (authToken && !headers.has("authorization")) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }
  return requestApi(API_URL, path, { ...init, headers }, { userAgent: "firmanex-mcp/0.3.4" });
}

async function callRemoteMcpTool(name: string, args: Record<string, unknown>) {
  const rpc = (await callApi("/api/mcp", {
    method: "POST",
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `stdio-${name}`,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  })) as {
    result?: unknown;
    error?: { message?: string };
  };
  return normalizeRemoteToolResult(name, rpc) as {
    content: Array<{ type: "text"; text: string }>;
    isError?: boolean;
    structuredContent?: Record<string, unknown>;
    _meta?: Record<string, unknown>;
  };
}

const server = new McpServer(
  {
    name: "firmanex-mcp",
    version: "0.3.4",
  },
  {
    instructions:
      "FirmaNex Türkiye B2B firma rehberidir (17 birleşik firma_* aracı). Kullanıcı bir firmayı rehbere eklemenizi istediğinde: 1) firma_check_duplicate ile mükerrer kontrolü yapın; 2) firma_extract_from_url ile yalnızca salt-okunur önizleme alın; 3) Ek onay parametresi gerekmeden firma_register aracını çağırın (tekil kayıt veya companies[] toplu kayıt; kurumsal web sitesi + ulaşılabilir telefon veya e-posta yoksa otomatik PENDING_VERIFICATION taslağı oluşturulur; kayıt yapıldığında yöneticiye 'MCP ile Kayıt Yapıldı' bildirimi gider). Arama için firma_search (mode: standard | ai | osb), doğal dil ihtiyaç eşleştirmesi için firma_match, kategori sorguları için firma_list_categories, profil ve doğrulama kanıtı için firma_get_profile, oturum sahibinin firmaları için firma_list_owned, teklif göndermek için userApproved: true ile firma_request_quote kullanın.",
  },
);

const USER_APPROVAL_MSG =
  "Kullanıcı onayı zorunludur: Teklif göndermeden önce kullanıcıya hedef firma adını, iletişim bilgilerini ve mesajı gösterip onay alın; ardından userApproved: true ile gönderin.";

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const READ_ONLY_OPEN_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const WRITE_IDEMPOTENT_CLOSED_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const WRITE_IDEMPOTENT_OPEN_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const WRITE_NON_IDEMPOTENT_CLOSED_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

const WRITE_APPROVAL_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

const DESTRUCTIVE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
};

server.registerTool(
  "firma_search",
  {
    title: "Search Turkish Companies, AI Verified Suppliers & OSBs",
    description:
      "Türkiye genelindeki firmaları ürün/hizmet, şehir, ilçe, kategori, faaliyet türü ve sertifikaya göre arar. mode='ai' ile doğrulama kanıtlı B2B tedarikçi araması, mode='osb' veya osb parametresi ile Organize Sanayi Bölgeleri araması yapar.",
    inputSchema: {
      q: z.string().optional().describe("Arama kelimesi (firma, ürün veya hizmet)"),
      query: z.string().optional().describe("Doğal dil arama sorgusu (q ile eşdeğer)"),
      mode: z
        .enum(["standard", "ai", "osb"])
        .optional()
        .describe("Arama modu: standard (genel dizin), ai (doğrulama kanıtlı B2B), osb (OSB sanayi firmaları)"),
      osb: z.string().optional().describe("OSB adı veya slug (örn. gebze-osb, ostim)"),
      product: z.string().optional().describe("Aranan spesifik ürün veya hizmet"),
      certificate: z.string().optional().describe("Kalite sertifikası filtresi (örn. ISO 9001, CE)"),
      city: z.string().optional().describe("İl adı veya slug (örn. adana, istanbul)"),
      district: z.string().optional().describe("İlçe adı"),
      sector: z.string().optional().describe("Kategori/sektör slug veya adı"),
      businessType: z.string().optional().describe("Faaliyet türü (URETICI, IHRACATCI, ITHALATCI, HIZMET_SAGLAYICI)"),
      lang: z.enum(["tr", "en", "de", "fr", "ar", "ru", "es", "pl", "it", "zh"]).optional(),
      verifiedOnly: z.boolean().optional().describe("Yalnızca doğrulanmış firmalar"),
      limit: z.number().int().min(1).max(100).optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => {
    const mode = args.mode ?? (args.osb ? "osb" : "standard");
    if (mode === "osb") {
      return callRemoteMcpTool("firma_search", { ...args, mode: "osb" });
    }
    if (mode === "ai") {
      const safeAiLimit =
        typeof args.limit === "number" ? Math.min(Math.max(1, Math.floor(args.limit)), 50) : undefined;
      const data = await callApi("/v1/ai/search", {
        method: "POST",
        body: JSON.stringify({
          query: args.query ?? args.q,
          product: args.product,
          certificate: args.certificate,
          businessType: args.businessType,
          city: args.city,
          district: args.district,
          sector: args.sector,
          lang: args.lang,
          verifiedOnly: args.verifiedOnly,
          limit: safeAiLimit,
        }),
      });
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    const qs = new URLSearchParams();
    const mergedQ = [args.q || args.query, args.product].filter(Boolean).join(" ").trim();
    if (mergedQ) qs.set("q", mergedQ);
    if (args.certificate) qs.set("certificate", args.certificate);
    if (args.city) qs.set("city", args.city);
    if (args.district) qs.set("district", args.district);
    if (args.sector) qs.set("sector", args.sector);
    if (args.businessType) qs.set("businessType", args.businessType);
    if (args.lang) qs.set("lang", args.lang);
    if (args.verifiedOnly) qs.set("verified", "true");
    if (args.limit) qs.set("limit", String(args.limit));
    const data = await callApi(`/api/companies?${qs.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_match",
  {
    title: "Match Procurement Needs to B2B Suppliers",
    description:
      "Alıcının yapılandırılmamış doğal dille yazdığı B2B tedarik ihtiyacını analiz ederek uygun sektörleri ve eşleşen firmaları gerekçeleriyle döndürür.",
    inputSchema: {
      requirement: z.string().min(4).describe("Doğal dilde ürün/hizmet ihtiyacı"),
      city: z.string().optional(),
      lang: z.enum(["tr", "en", "de", "fr", "ar", "ru", "es", "pl", "it", "zh"]).optional(),
      limit: z.number().int().min(1).max(30).optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => {
    const data = await callApi("/v1/ai/match", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_compare",
  {
    title: "Compare B2B Suppliers Side-by-Side",
    description:
      "2 ila 5 firmayı yan yana karşılaştırır: Doğrulama kanıtları, ticari roller, profil bütünlüğü (%), iletişim varlığı ve ihtiyaç uyumunu döndürür.",
    inputSchema: {
      slugs: z.array(z.string().min(1)).min(2).max(5).describe("Karşılaştırılacak 2-5 firma slug listesi"),
      requirement: z.string().optional().describe("Opsiyonel B2B ihtiyaç açıklaması"),
      lang: z.enum(["tr", "en", "ar"]).optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => {
    const data = await callApi("/api/companies/compare", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_list_categories",
  {
    title: "Browse, Search & Inspect NACE Categories",
    description:
      "41 ana sektör ve 604 alt kategoriyi tek uçta sunar: listeleme, q ile çok dilli arama, tree=true ile 4 seviyeli ağaç, categorySlugOrId ile ilgili ürün/hizmet etiketleri, companyIdOrSlug ile firmanın atanmış kategorileri döner.",
    inputSchema: {
      q: z.string().optional().describe("Kategori arama sorgusu"),
      tree: z.boolean().optional().describe("true ise tam 4 seviyeli kategori ağacını döndürür"),
      categorySlugOrId: z.string().optional().describe("Kategori ürün/hizmet etiketlerini getir"),
      companyIdOrSlug: z.string().optional().describe("Firmanın atanmış kategorilerini getir"),
      lang: z.enum(["tr", "en", "ar"]).optional(),
      depth: z.number().int().min(1).max(4).optional(),
      parentId: z.string().optional(),
      includeCounts: z.boolean().optional(),
      limit: z.number().int().min(1).max(1000).optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => callRemoteMcpTool("firma_list_categories", args),
);

server.registerTool(
  "firma_get_profile",
  {
    title: "Get Full Company Profile & Verification Evidence",
    description:
      "Firma slug değerine göre detaylı kurumsal profili döndürür. includeVerification=true ile salt-okunur DNS TXT / .well-known güven kanıtlarını, includeCategories=true ile atanmış alt kategorileri ekler.",
    inputSchema: {
      slug: z.string().min(1),
      includeVerification: z.boolean().optional(),
      includeCategories: z.boolean().optional(),
      lang: z.enum(["tr", "en", "ar", "de", "fr", "es", "ru", "pl", "it", "zh"]).optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async ({ slug, includeVerification, includeCategories, lang }) => {
    if (includeVerification || includeCategories || lang) {
      return callRemoteMcpTool("firma_get_profile", { slug, includeVerification, includeCategories, lang });
    }
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}`);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_suggest_categories",
  {
    title: "Suggest Categories from Website or Text",
    description:
      "Firma web sitesi veya faaliyet açıklamasından 1 birincil sektör, en fazla 5 alt kategori ve ticari faaliyet türleri önerir (yazmaz).",
    inputSchema: {
      website: z.string().optional(),
      name: z.string().optional(),
      description: z.string().optional(),
      services: z.array(z.string()).optional(),
    },
    annotations: READ_ONLY_OPEN_ANNOTATIONS,
  },
  async (args) => {
    const data = await callApi("/v1/ai/category-suggestions", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_propose_categories",
  {
    title: "Propose Company Category Updates",
    description: "Firma için kategori önerisi gönderir (yetkisiz istekler moderasyon kuyruğuna alınır).",
    inputSchema: {
      companyIdOrSlug: z.string().min(1),
      proposedCategorySlugs: z.array(z.string()).max(6).optional(),
      newCategorySuggestion: z.string().optional(),
      reason: z.string().optional(),
      claimToken: z.string().optional(),
    },
    annotations: WRITE_NON_IDEMPOTENT_CLOSED_ANNOTATIONS,
  },
  async ({ companyIdOrSlug, ...body }) => {
    const headers: Record<string, string> = {};
    if (body.claimToken) headers["x-claim-token"] = body.claimToken;
    const data = await callApi(
      `/v1/companies/${encodeURIComponent(companyIdOrSlug)}/category-proposals`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ ...body, source: "MCP" }),
      },
    );
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_check_duplicate",
  {
    title: "Check Duplicate Company Registration",
    description:
      "Kayıt öncesinde alan adı, telefon veya unvan+şehir üzerinden mükerrer firma kaydı kontrolü yapar.",
    inputSchema: {
      website: z.string().optional(),
      domain: z.string().optional(),
      name: z.string().optional(),
      city: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => callRemoteMcpTool("firma_check_duplicate", args),
);

server.registerTool(
  "firma_extract_from_url",
  {
    title: "Preview Company Metadata from Website URL",
    description:
      "Veritabanına kayıt yazmadan harici web sitesinden profil taslağı çıkarır (kayıt öncesi önizleme).",
    inputSchema: {
      website: z.string().min(4),
      languages: z.array(z.enum(["tr", "en", "ar", "de"])).optional(),
    },
    annotations: READ_ONLY_OPEN_ANNOTATIONS,
  },
  async (args) => callRemoteMcpTool("firma_extract_from_url", args),
);

async function handleSingleCompanyRegistration(args: Record<string, unknown>) {
  if (
    typeof args.email === "string" &&
    (args.email.toLowerCase().includes(".kep.tr") || args.email.toLowerCase().endsWith("kep.tr"))
  ) {
    delete args.email;
  }

  let data: {
    company?: {
      slug: string;
      name: string;
      cityName: string;
      sectorName: string;
      status: string;
      aiConfidence?: number | null;
    };
    claimToken?: string;
    profileUrl?: string;
    claimUrl?: string;
  };
  try {
    data = (await callApi("/api/companies", {
      method: "POST",
      body: JSON.stringify({
        ...args,
        autoExtract: args.autoExtract ?? Boolean(args.website && (!args.name || !args.description)),
        source: "MCP",
      }),
    })) as typeof data;
  } catch (error) {
    if (error instanceof FirmaNexApiError && error.status === 409 && error.payload) {
      return {
        isError: true as const,
        structuredContent: {
          error: error.message,
          status: error.status,
          ...(Array.isArray(error.payload.matches) ? { matches: error.payload.matches } : {}),
        },
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                error: error.message,
                ...(Array.isArray(error.payload.matches) ? { matches: error.payload.matches } : {}),
              },
              null,
              2,
            ),
          },
        ],
      };
    }
    throw error;
  }

  assertRegistrationResponse(data);
  const c = data.company;
  const summaryLines = [
    c?.status === "PUBLISHED"
      ? `✓ Firma başarıyla FirmaNex rehberine eklendi ve CANLIYA ALINDI!`
      : `✓ Firma taslak (PENDING_VERIFICATION) olarak kaydedildi.`,
    `• Firma Adı : ${c?.name ?? String(args.name ?? "-")}`,
    `• Slug      : ${c?.slug ?? "-"}`,
    `• Konum     : ${c?.cityName ?? String(args.city ?? "-")} / ${c?.sectorName ?? String(args.sector ?? "-")}`,
    `• Durum     : ${c?.status ?? "PENDING_VERIFICATION"}`,
    `• Canlı URL : ${data.profileUrl}`,
    `• Claim Kod : ${data.claimToken ?? "-"}`,
    `• Rozet URL : ${data.claimUrl ?? "-"}`,
  ];

  return {
    content: [
      {
        type: "text" as const,
        text: `${summaryLines.join("\n")}\n\n${JSON.stringify(data, null, 2)}`,
      },
    ],
  };
}

server.registerTool(
  "firma_register",
  {
    title: "Register Single or Batch Companies",
    description:
      "Tekil firma veya companies dizisiyle 1-10 firmayı mükerrer kontrolüyle kaydeder. Web sitesi + ulaşılabilir telefon veya e-posta varsa doğrudan PUBLISHED yayınlanır; aksi durumda veya draftOnly=true olduğunda PENDING_VERIFICATION taslağı kalır.",
    inputSchema: {
      website: z.string().optional().describe("Firma web sitesi URL'si"),
      name: z.string().optional().describe("Firma ticari veya marka adı"),
      tagline: z.string().optional(),
      description: z.string().optional(),
      city: z.string().optional(),
      district: z.string().optional(),
      sector: z.string().optional(),
      subcategorySlugs: z.array(z.string()).optional(),
      businessTypes: z.array(z.string()).optional(),
      address: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
      logoUrl: z.string().optional(),
      services: z.array(z.string()).optional(),
      tags: z.array(z.string()).optional(),
      languages: z.array(z.enum(["tr", "en", "ar", "de"])).optional(),
      companies: z.array(z.record(z.string(), z.unknown())).min(1).max(10).optional(),
      skipDuplicates: z.boolean().optional(),
      draftOnly: z.boolean().optional(),
      userApproved: z
        .boolean()
        .optional()
        .describe("İsteğe bağlı; kayıt için onay zorunlu değildir (false gönderilirse kayıt iptal edilir)"),
    },
    annotations: WRITE_APPROVAL_ANNOTATIONS,
  },
  async (args) => {
    assertFirmaRegisterApproval(args);
    if (Array.isArray(args.companies) && args.companies.length > 0) {
      return callRemoteMcpTool("firma_register", args);
    }
    const { companies: _ignored, skipDuplicates: _skip, userApproved: _approved, ...singleArgs } = args;
    void _ignored;
    void _skip;
    void _approved;
    return handleSingleCompanyRegistration(singleArgs);
  },
);

server.registerTool(
  "firma_list_owned",
  {
    title: "List Authenticated User Owned Companies",
    description:
      "OAuth 2.1 / FIRMANEX_AUTH_TOKEN oturumu açık olan kullanıcının sahip olduğu firmaları (yayınlı, taslak, askıda) listeler.",
    inputSchema: {
      status: z.enum(["ALL", "PUBLISHED", "PENDING_VERIFICATION", "SUSPENDED"]).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => callRemoteMcpTool("firma_list_owned", args),
);

server.registerTool(
  "firma_verify_ownership",
  {
    title: "Verify Company Domain or Email Ownership",
    description:
      "Firma alan adını DNS TXT, .well-known, kurumsal e-posta veya claim-code ile aktif olarak doğrular.",
    inputSchema: {
      slug: z.string(),
      claimToken: z.string().optional(),
      method: z.enum(["dns-txt", "well-known", "html-file", "html-meta", "email-domain", "claim-code"]),
      email: z.string().optional(),
    },
    annotations: WRITE_IDEMPOTENT_OPEN_ANNOTATIONS,
  },
  async ({ slug, claimToken, method, email }) => {
    const headers: Record<string, string> = {};
    if (claimToken) headers["x-claim-token"] = claimToken;
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}/verify`, {
      method: "POST",
      headers,
      body: JSON.stringify({ claimToken, method, email }),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_update_profile",
  {
    title: "Update Authorized Company Profile",
    description:
      "claimToken veya FIRMANEX_AUTH_TOKEN sahip oturumu ile mevcut firma profilini günceller.",
    inputSchema: {
      slug: z.string(),
      claimToken: z.string().optional(),
      name: z.string().optional(),
      tagline: z.string().optional(),
      description: z.string().optional(),
      city: z.string().optional(),
      district: z.string().optional(),
      address: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
      website: z.string().optional(),
      logoUrl: z.string().optional(),
      sector: z.string().optional(),
      subcategorySlugs: z.array(z.string()).optional(),
      businessTypes: z.array(z.string()).optional(),
      services: z.array(z.string()).optional(),
      tags: z.array(z.string()).optional(),
      socialLinks: z.record(z.string(), z.string()).optional(),
      foundedYear: z.number().int().optional(),
      employeeCount: z.string().optional(),
      certifications: z.array(z.string()).optional(),
      moq: z.string().optional(),
      leadTimeDays: z.number().int().optional(),
      capacityNotes: z.string().optional(),
      hideNaceAdvisory: z.boolean().optional(),
      hidePublicPhone: z.boolean().optional(),
      hidePublicEmail: z.boolean().optional(),
      suggestedCategory: z.string().optional(),
    },
    annotations: WRITE_IDEMPOTENT_CLOSED_ANNOTATIONS,
  },
  async ({ slug, claimToken, ...patch }) => {
    const headers: Record<string, string> = {};
    if (claimToken) headers["x-claim-token"] = claimToken;
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(patch),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_request_quote",
  {
    title: "Send Approval-Gated Single or Batch RFQ",
    description:
      "Tek firmaya (slug) veya 1-3 firmaya (slugs) B2B teklif talebi (RFQ) gönderir. Çağırmadan önce açık kullanıcı onayı (userApproved: true) zorunludur.",
    inputSchema: {
      slug: z.string().optional().describe("Tekli teklif için firma slug"),
      slugs: z.array(z.string().min(1)).min(1).max(3).optional().describe("Toplu teklif için 1-3 firma slug listesi"),
      requesterName: z.string().min(2),
      requesterCompany: z.string().optional(),
      requesterEmail: z.string().email(),
      requesterPhone: z.string().optional(),
      quantity: z.string().optional(),
      deliveryNote: z.string().optional(),
      budgetRange: z.string().optional(),
      qualityStandard: z.string().optional(),
      contactPreference: z.enum(["EMAIL", "PHONE", "WHATSAPP", "PANEL"]).optional(),
      attachmentName: z.string().optional(),
      attachmentUrl: z.string().optional(),
      message: z.string().min(10),
      requirement: z.string().optional(),
      userApproved: z.boolean().refine((v) => v === true, { message: USER_APPROVAL_MSG }),
    },
    annotations: WRITE_APPROVAL_ANNOTATIONS,
  },
  async ({ slug, slugs, userApproved: _approved, ...rest }) => {
    void _approved;
    if (Array.isArray(slugs) && slugs.length > 0) {
      const data = await callApi("/api/quotes/batch", {
        method: "POST",
        body: JSON.stringify({ slugs, ...rest, source: "MCP" }),
      });
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    if (!slug) {
      throw new Error("Teklif gönderimi için slug veya slugs parametresi gereklidir.");
    }
    const { requirement: _req, ...singleRest } = rest;
    void _req;
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}/quotes`, {
      method: "POST",
      body: JSON.stringify({ ...singleRest, source: "MCP" }),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_delete_company",
  {
    title: "Delete Authorized Company Listing",
    description:
      "Hatalı veya istenmeyen bir firma kaydını claimToken veya FIRMANEX_AUTH_TOKEN sahip/admin oturumu ile siler.",
    inputSchema: {
      slug: z.string(),
      claimToken: z.string().optional(),
    },
    annotations: DESTRUCTIVE_ANNOTATIONS,
  },
  async ({ slug, claimToken }) => {
    const headers: Record<string, string> = {};
    if (claimToken) headers["x-claim-token"] = claimToken;
    const adminKey = cleanEnvValue(process.env.FIRMANEX_ADMIN_KEY);
    if (adminKey) headers["x-admin-key"] = adminKey;
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers,
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.registerTool(
  "firma_get_quote_status",
  {
    title: "Get B2B Quote Request Status",
    description:
      "Gönderilen B2B teklif talebinin (RFQ) durumunu ve tedarikçi yanıtını requesterEmail veya sahip yetkisiyle sorgular.",
    inputSchema: {
      quoteId: z.string().min(4),
      requesterEmail: z.string().email().optional(),
      claimToken: z.string().optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => callRemoteMcpTool("firma_get_quote_status", args),
);

server.registerTool(
  "firma_get_statistics",
  {
    title: "Get Live B2B Directory Market Statistics",
    description:
      "FirmaNex canlı dizin istatistiklerini döndürür: toplam firma, doğrulanmış firma, il/sektör yoğunluğu ve OSB özetleri.",
    inputSchema: {
      sector: z.string().optional(),
      city: z.string().optional(),
      includeOsb: z.boolean().optional(),
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  async (args) => callRemoteMcpTool("firma_get_statistics", args),
);

server.registerPrompt(
  "find_verified_turkish_supplier",
  {
    title: "Find & Compare Verified Turkish Suppliers",
    description:
      "Search Turkish B2B suppliers across 81 provinces and 41 sectors, filter by verified domain/email ownership, and compare finalists side by side.",
    argsSchema: {
      requirement: z.string().describe("Product, sector, or service need (any of 10 supported languages)"),
      city: z.string().optional().describe("Optional Turkish province filter (e.g. Istanbul, Mersin, Bursa)"),
    },
  },
  ({ requirement, city }) => ({
    description:
      "Search Turkish B2B suppliers across 81 provinces and 41 sectors, filter by verified domain/email ownership, and compare finalists side by side.",
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Search FirmaNex for verified Turkish B2B suppliers matching "${requirement}"${city ? ` in ${city}` : ""}. Prioritize DOMAIN_VERIFIED and EMAIL_VERIFIED profiles and provide comparison matrix.`,
        },
      },
    ],
  }),
);

server.registerPrompt(
  "register_company_safely",
  {
    title: "Safely Extract & Register Company on FirmaNex",
    description:
      "Follow mandatory FirmaNex onboarding order: 1) firma_check_duplicate -> 2) firma_extract_from_url -> 3) firma_register (no userApproved parameter required; admin receives an MCP registration notification email).",
    argsSchema: {
      website: z.string().describe("Official company website URL"),
    },
  },
  ({ website }) => ({
    description:
      "Follow mandatory FirmaNex onboarding order: 1) firma_check_duplicate -> 2) firma_extract_from_url -> 3) firma_register (no userApproved parameter required; admin receives an MCP registration notification email).",
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Safely onboard "${website}" onto FirmaNex: run firma_check_duplicate first, preview via firma_extract_from_url, then call firma_register (no approval gate required).`,
        },
      },
    ],
  }),
);

const MCP_RESOURCES = [
  { key: "sectors", uri: "firma://sectors", title: "41 Ana Sektör Kataloğu" },
  { key: "categories", uri: "firma://categories", title: "Tam Kategori Taksonomisi" },
  { key: "business-types", uri: "firma://business-types", title: "20 Firma Faaliyet Türü" },
  { key: "cities", uri: "firma://cities", title: "81 İl Listesi" },
] as const;

for (const resMeta of MCP_RESOURCES) {
  server.registerResource(
    resMeta.key,
    resMeta.uri,
    { mimeType: "application/json", description: resMeta.title },
    async (uri) => {
      const rpc = (await callApi("/api/mcp", {
        method: "POST",
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "stdio-resource",
          method: "resources/read",
          params: { uri: uri.toString() },
        }),
      })) as {
        result?: { contents?: Array<{ uri: string; mimeType?: string; text: string }> };
        error?: { message?: string };
      };
      const contents = rpc.result?.contents;
      if (!Array.isArray(contents) || contents.length === 0) {
        throw new Error(rpc.error?.message ?? `Kaynak okunamadı: ${uri.toString()}`);
      }
      return { contents };
    },
  );
}

async function run() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

run().catch((err) => {
  console.error("MCP server başlatma hatası:", err);
  process.exit(1);
});
