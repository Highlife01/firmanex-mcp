#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { assertRegistrationResponse, requestApi } from "./api.js";

const API_URL = (
  process.env.FIRMANEX_API_URL ||
  process.env.FIRMAAI_API_URL ||
  "https://www.firmanex.com.tr"
).replace(/\/$/, "");

async function callApi(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const authToken = process.env.FIRMANEX_AUTH_TOKEN?.trim();
  if (authToken && !headers.has("authorization")) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }
  return requestApi(API_URL, path, { ...init, headers }, { userAgent: "firmanex-mcp/0.3.2" });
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
    result?: { content?: Array<{ type: string; text: string }> };
    error?: { message?: string };
  };
  if (rpc.error) {
    throw new Error(rpc.error.message ?? `MCP aracı başarısız: ${name}`);
  }
  const text = rpc.result?.content?.[0]?.text;
  return {
    content: [{ type: "text" as const, text: text ?? JSON.stringify(rpc.result ?? {}, null, 2) }],
  };
}

const server = new McpServer(
  {
    name: "firmanex-mcp",
    version: "0.3.2",
  },
  {
    instructions:
      "FirmaNex Türkiye B2B firma rehberidir. Kullanıcı bir firmayı rehbere eklemenizi istediğinde firma_check_duplicate ve firma_extract_from_url ile önizleyip doğru verilerle firma_register aracını çağırın; firma_register varsayılan olarak doğrudan PUBLISHED yapar. Taslak isteniyorsa firma_create_draft veya draftOnly:true kullanın. Bilgi uydurmayın, kullanıcı talebi olmadan üçüncü taraf adına kayıt oluşturmayın ve kayıt sonucundaki profileUrl ile claimUrl adreslerini iletin. Firma aramak için firma_search / firma_search_b2b_ai, karşılaştırmak için firma_compare kullanın. Teklif gönderimi için kullanıcı onayı zorunludur.",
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

server.tool(
  "firma_search_b2b_ai",
  "AI Ajanları için standart doğrulanmış B2B tedarikçi araması: Doğrulama kanıtları, ürün listeleri, ticari roller (Üretici, İhracatçı) ve doğrudan teklif (RFQ) bağlantılarıyla yapılandırılmış sonuç döndürür.",
  {
    query: z.string().optional().describe("Doğal dil arama sorgusu (örn: Mersin'de kırmızı mercimek ihracatçısı bul)"),
    city: z.string().optional().describe("Şehir adı veya slug (örn: mersin, istanbul)"),
    district: z.string().optional().describe("İlçe adı"),
    sector: z.string().optional().describe("Sektör slug veya adı"),
    product: z.string().optional().describe("Ürün adı (örn: kırmızı mercimek, CNC torna)"),
    businessType: z.string().optional().describe("Faaliyet rolü (URETICI, IHRACATCI, ITHALATCI, HIZMET_SAGLAYICI)"),
    verifiedOnly: z.boolean().optional().describe("Yalnızca resmi alan adı veya e-posta ile doğrulanmış tedarikçiler"),
    limit: z.number().int().min(1).max(50).optional(),
    lang: z.enum(["tr", "en", "ar"]).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => {
    const data = await callApi("/v1/ai/search", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "firma_search",
  "Türkiye genelindeki firmaları ürün/hizmet, şehir, ilçe, kategori, faaliyet türü ve dil (tr/en/ar) bazında arar.",
  {
    q: z.string().optional().describe("Arama kelimesi (firma, ürün veya hizmet)"),
    query: z.string().optional().describe("Arama kelimesi (q alanı ile eşdeğer)"),
    product: z.string().optional().describe("Aranan spesifik ürün veya hizmet"),
    certificate: z.string().optional().describe("Kalite sertifikası filtresi (örn. ISO 9001, CE, IATF 16949)"),
    city: z.string().optional().describe("İl adı veya slug (örn. adana, istanbul)"),
    district: z.string().optional().describe("İlçe adı"),
    sector: z.string().optional().describe("Kategori/sektör slug veya adı"),
    businessType: z.string().optional().describe("Faaliyet türü (örn. IHRACATCI, URETICI)"),
    lang: z.enum(["tr", "en", "ar"]).optional(),
    verifiedOnly: z.boolean().optional().describe("Yalnızca doğrulanmış firmalar"),
    limit: z.number().int().min(1).max(50).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => {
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

server.tool(
  "firma_match_ai",
  "Alıcının doğal dille yazdığı B2B ihtiyacını analiz ederek uygun kategorileri ve firmaları eşleştirme gerekçeleriyle döndürür.",
  {
    requirement: z.string().min(4).describe("Doğal dilde ürün/hizmet ihtiyacı"),
    city: z.string().optional(),
    lang: z.enum(["tr", "en", "ar"]).optional(),
    limit: z.number().int().min(1).max(30).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => {
    const data = await callApi("/v1/ai/match", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "firma_compare",
  "2 ila 5 firmayı yan yana karşılaştırır: Doğrulama kanıtları, ticari roller, profil bütünlüğü (%), iletişim varlığı ve ihtiyaç anahtar kelime uyumunu döndürür.",
  {
    slugs: z.array(z.string().min(1)).min(2).max(5).describe("Karşılaştırılacak 2-5 firma slug listesi"),
    requirement: z.string().optional().describe("Opsiyonel B2B ihtiyaç açıklaması"),
    lang: z.enum(["tr", "en", "ar"]).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => {
    const data = await callApi("/api/companies/compare", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "category_search",
  "40 ana sektör ve 594+ alt kategori içinde çok dilli (TR/EN/AR) ve yazım hatası toleranslı kategori araması yapar.",
  {
    q: z.string().min(1),
    lang: z.enum(["tr", "en", "ar"]).optional(),
    limit: z.number().int().min(1).max(50).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => {
    const qs = new URLSearchParams({ q: args.q });
    if (args.lang) qs.set("lang", args.lang);
    if (args.limit) qs.set("limit", String(args.limit));
    const data = await callApi(`/v1/categories/search?${qs.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "category_get_tree",
  "4 seviyeli tam kategori ağacını ve faaliyet türlerini getirir.",
  {
    lang: z.enum(["tr", "en", "ar"]).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => {
    const qs = new URLSearchParams();
    if (args.lang) qs.set("lang", args.lang);
    const data = await callApi(`/v1/categories/tree?${qs.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "category_suggest_for_company",
  "Firma web sitesi veya metninden 1 birincil kategori, en fazla 5 alt kategori, faaliyet türleri ve ürün/hizmet etiketleri önerir.",
  {
    website: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    services: z.array(z.string()).optional(),
  },
  READ_ONLY_OPEN_ANNOTATIONS,
  async (args) => {
    const data = await callApi("/v1/ai/category-suggestions", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "company_get_categories",
  "Bir firmanın birincil kategorisini, ek alt kategorilerini ve faaliyet türlerini getirir.",
  {
    companyIdOrSlug: z.string().min(1),
  },
  READ_ONLY_ANNOTATIONS,
  async ({ companyIdOrSlug }) => {
    const data = await callApi(`/v1/companies/${encodeURIComponent(companyIdOrSlug)}/categories`);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "company_propose_categories",
  "Firma için kategori önerisi gönderir (yetkisiz istekler moderasyon kuyruğuna alınır).",
  {
    companyIdOrSlug: z.string().min(1),
    proposedCategorySlugs: z.array(z.string()).max(6).optional(),
    newCategorySuggestion: z.string().optional(),
    reason: z.string().optional(),
    claimToken: z.string().optional(),
  },
  WRITE_NON_IDEMPOTENT_CLOSED_ANNOTATIONS,
  async ({ companyIdOrSlug, ...body }) => {
    const data = await callApi(
      `/v1/companies/${encodeURIComponent(companyIdOrSlug)}/category-proposals`,
      {
        method: "POST",
        body: JSON.stringify({ ...body, source: "MCP" }),
      },
    );
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "category_get_related_services",
  "Kategoriye ait ticari ürün ve hizmet etiketlerini getirir.",
  {
    categorySlugOrId: z.string().min(1),
  },
  READ_ONLY_ANNOTATIONS,
  async ({ categorySlugOrId }) => {
    const data = await callApi(`/v1/categories/${encodeURIComponent(categorySlugOrId)}?resolveAlias=1`);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              category: data.category,
              relatedProducts: data.relatedProducts,
              relatedServices: data.relatedServices,
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.tool(
  "firma_get_profile",
  "Firma slug değerine göre detaylı firma profilini döndürür.",
  {
    slug: z.string().min(1),
  },
  READ_ONLY_ANNOTATIONS,
  async ({ slug }) => {
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}`);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "firma_extract_from_url",
  "Verilen firma web sitesinden otomatik profil taslağı çıkarır (kayıt oluşturmaz).",
  {
    website: z.string().min(4),
    languages: z.array(z.enum(["tr", "en", "ar", "de"])).optional(),
  },
  READ_ONLY_OPEN_ANNOTATIONS,
  async (args) => {
    const data = await callApi("/api/extract", {
      method: "POST",
      body: JSON.stringify(args),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

const registerCompanySchema = {
  website: z
    .string()
    .optional()
    .describe("Firma web sitesi URL'si (örn. https://ornekfirma.com.tr) - Otomatik AI bilgi çıkarımı için"),
  name: z.string().optional().describe("Firma ticari veya marka adı"),
  tagline: z.string().optional().describe("Kısa slogan veya tek cümlelik özet"),
  description: z
    .string()
    .optional()
    .describe("Detaylı firma tanıtım açıklaması (en az 20 karakter)"),
  city: z.string().optional().describe("İl adı veya slug (örn. adana, istanbul, ankara, bursa)"),
  district: z.string().optional().describe("İlçe adı (örn. seyhan, kadikoy, nilufer)"),
  sector: z
    .string()
    .optional()
    .describe("Ana sektör slug veya adı (örn. makine-sanayi, gida-tarim, teknoloji)"),
  subcategorySlugs: z
    .array(z.string())
    .optional()
    .describe("Alt kategori slug listesi (en fazla 5)"),
  businessTypes: z
    .array(z.string())
    .optional()
    .describe("Faaliyet türleri (URETICI, IHRACATCI, TOPTANCI, HIZMET_SAGLAYICI vb.)"),
  address: z.string().optional().describe("Firma açık adresi"),
  phone: z.string().optional().describe("İletişim telefonu (örn. +90 322 123 45 67)"),
  email: z
    .string()
    .optional()
    .describe("Kurumsal iletişim e-postası (KEP adresi girilmemelidir)"),
  logoUrl: z.string().optional().describe("Firma logo URL'si"),
  services: z.array(z.string()).optional().describe("Sunulan ürün ve hizmet etiketleri"),
  tags: z.array(z.string()).optional().describe("Arama etiketleri"),
  languages: z.array(z.enum(["tr", "en", "ar", "de"])).optional().describe("Profil dilleri"),
  draftOnly: z
    .boolean()
    .optional()
    .describe(
      "true ise onay bekleyen taslak olarak kaydeder; false veya verilmezse doğrudan CANLIYA alır (varsayılan: false)",
    ),
  userApproved: z
    .boolean()
    .optional()
    .describe("Kullanıcı firma kaydını onayladıysa true"),
};

async function handleCompanyRegistration(args: Record<string, unknown>) {
  if (
    typeof args.email === "string" &&
    (args.email.toLowerCase().includes(".kep.tr") || args.email.toLowerCase().endsWith("kep.tr"))
  ) {
    delete args.email;
  }

  const data = (await callApi("/api/companies", {
    method: "POST",
    body: JSON.stringify({
      ...args,
      autoExtract: args.autoExtract ?? Boolean(args.website && (!args.name || !args.description)),
      source: "MCP",
    }),
  })) as {
    ok?: boolean;
    company?: {
      slug: string;
      name: string;
      cityName: string;
      sectorName: string;
      status: string;
      aiConfidence?: number | null;
    };
    claimToken?: string;
    verificationToken?: string;
    profileUrl?: string;
    claimUrl?: string;
    verificationInstructions?: {
      dnsTxt?: string;
      wellKnown?: string;
      emailDomain?: string;
    };
  };

  assertRegistrationResponse(data);
  const c = data.company;

  const summaryLines = [
    c?.status === "PUBLISHED"
      ? `✓ Firma başarıyla FirmaNex rehberine eklendi ve CANLIYA ALINDI!`
      : `✓ Firma taslak olarak başarıyla kaydedildi.`,
    `• Firma Adı : ${c?.name ?? args.name ?? "-"}`,
    `• Slug      : ${c?.slug ?? "-"}`,
    `• Konum     : ${c?.cityName ?? args.city ?? "-"} / ${c?.sectorName ?? args.sector ?? "-"}`,
    `• Durum     : ${c?.status ?? "PUBLISHED"}`,
    c?.aiConfidence !== null && c?.aiConfidence !== undefined
      ? `• AI Skoru  : %${c.aiConfidence}`
      : null,
    `• Canlı URL : ${data.profileUrl}`,
    `• Claim Kod : ${data.claimToken ?? "-"}`,
    `• Rozet URL : ${data.claimUrl}`,
  ].filter(Boolean);

  return {
    content: [
      {
        type: "text" as const,
        text: `${summaryLines.join("\n")}\n\n${JSON.stringify(
          data,
          null,
          2,
        )}`,
      },
    ],
  };
}

server.tool(
  "firma_register",
  "Kullanıcı bir firmayı FirmaNex rehberine eklemenizi istediğinde firma ilanı oluşturur. Web sitesi için önce firma_extract_from_url ile bilgileri önizleyin; bu araç varsayılan olarak profili doğrudan PUBLISHED yapar. Taslak isteniyorsa draftOnly:true gönderin. Bilgi uydurmayın; kayıt sonucundaki profileUrl ve claimUrl adreslerini iletin. Web sitesi verilebilir veya firma alanları doğrudan gönderilebilir.",
  registerCompanySchema,
  WRITE_APPROVAL_ANNOTATIONS,
  handleCompanyRegistration,
);

server.tool(
  "firma_create_draft",
  "Kullanıcı için firma ilanı taslağı oluşturur. Web sitesinden otomatik çıkarım yaparak veya verilen bilgilerle PENDING_VERIFICATION kaydı üretir (varsayılan draftOnly=true). Kullanıcı doğrudan yayınlanmasını istiyorsa firma_register aracını tercih edin veya draftOnly:false gönderin.",
  {
    ...registerCompanySchema,
    draftOnly: z
      .boolean()
      .optional()
      .describe("Varsayılan true (taslak olarak kaydeder); doğrudan yayınlamak için false gönderin"),
  },
  WRITE_APPROVAL_ANNOTATIONS,
  async (args) =>
    handleCompanyRegistration({
      ...args,
      draftOnly: args.draftOnly ?? true,
    }),
);

server.tool(
  "firma_check_duplicate",
  "Kayıt öncesinde bir firmanın web sitesi/alan adı, telefonu veya unvan+şehir üzerinden FirmaNex dizininde daha önce kayıtlı olup olmadığını kontrol eder. / Check if a company already exists in FirmaNex before creating a duplicate listing.",
  {
    website: z.string().optional().describe("Web sitesi URL'si (örn: https://www.structiva.com.tr)"),
    domain: z.string().optional().describe("Alan adı (örn: structiva.com.tr)"),
    name: z.string().optional().describe("Firma ünvanı"),
    city: z.string().optional().describe("Şehir adı veya slug"),
    phone: z.string().optional().describe("Telefon numarası"),
    email: z.string().optional().describe("E-posta adresi"),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => callRemoteMcpTool("firma_check_duplicate", args),
);

server.tool(
  "firma_list_categories",
  "FirmaNex 40 ana sektör ve 594+ alt kategorisini TR/EN/AR isimleri, NACE kodları ve opsiyonel firma sayılarıyla listeler. / List all FirmaNex B2B categories with NACE codes and optional counts.",
  {
    lang: z.enum(["tr", "en", "ar"]).optional(),
    depth: z.number().int().min(1).max(4).optional(),
    parentId: z.string().optional(),
    includeCounts: z.boolean().optional(),
    limit: z.number().int().min(1).max(1000).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => callRemoteMcpTool("firma_list_categories", args),
);

server.tool(
  "firma_bulk_register",
  "Kullanıcının açık onayıyla (userApproved: true) 1 ila 10 firmayı mükerrer kontrolü yaparak toplu kaydeder. / Bulk register 1-10 companies with explicit user approval and duplicate checks.",
  {
    companies: z.array(z.record(z.string(), z.unknown())).min(1).max(10),
    draftOnly: z.boolean().optional(),
    skipDuplicates: z.boolean().optional(),
    userApproved: z.boolean().refine((v) => v === true, {
      message: "Kullanıcı onayı (userApproved: true) toplu kayıt için zorunludur.",
    }),
  },
  WRITE_APPROVAL_ANNOTATIONS,
  async (args) => callRemoteMcpTool("firma_bulk_register", args),
);

server.tool(
  "firma_verify_ownership",
  "Firma alan adını DNS TXT, .well-known veya kurumsal e-posta ile doğrular (claimToken veya Bearer oturumu kabul edilir).",
  {
    slug: z.string(),
    claimToken: z.string().optional(),
    method: z.enum(["dns-txt", "well-known", "email-domain", "claim-code"]),
    email: z.string().optional(),
  },
  WRITE_IDEMPOTENT_OPEN_ANNOTATIONS,
  async ({ slug, claimToken, method, email }) => {
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}/verify`, {
      method: "POST",
      body: JSON.stringify({ claimToken, method, email }),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "firma_update_profile",
  "claimToken veya FIRMANEX_AUTH_TOKEN (Authorization: Bearer) sahip oturumu ile mevcut firma profilini günceller.",
  {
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
  },
  WRITE_IDEMPOTENT_CLOSED_ANNOTATIONS,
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

server.tool(
  "firma_request_quote",
  "Yayınlanmış bir firmaya B2B teklif talebi gönderir. ÖNEMLİ: Çağırmadan önce kullanıcıya hedef firma adı ve teklif mesajını gösterip açık onay aldıktan sonra userApproved: true ile gönderin.",
  {
    slug: z.string(),
    requesterName: z.string(),
    requesterCompany: z.string().optional(),
    requesterEmail: z.string().email(),
    requesterPhone: z.string().optional(),
    quantity: z.string().optional(),
    deliveryNote: z.string().optional(),
    budgetRange: z.string().optional(),
    qualityStandard: z.string().optional(),
    contactPreference: z.enum(["EMAIL", "PHONE", "WHATSAPP", "PANEL"]).optional(),
    message: z.string().min(10),
    userApproved: z.boolean().refine((v) => v === true, { message: USER_APPROVAL_MSG }).describe("Kullanıcı teklif gönderimini açıkça onayladıysa true"),
  },
  WRITE_APPROVAL_ANNOTATIONS,
  async ({ slug, userApproved: _approved, ...rest }) => {
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}/quotes`, {
      method: "POST",
      body: JSON.stringify({ ...rest, source: "MCP" }),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "firma_request_batch_quote",
  "Karşılaştırılan 1 ila 3 firmaya tek seferde B2B toplu teklif (RFQ) talebi gönderir. ÖNEMLİ: Çağırmadan önce kullanıcıdan açık onay alıp userApproved: true geçin.",
  {
    slugs: z.array(z.string().min(1)).min(1).max(3),
    requesterName: z.string().min(2),
    requesterCompany: z.string().optional(),
    requesterEmail: z.string().email(),
    requesterPhone: z.string().optional(),
    quantity: z.string().optional(),
    deliveryNote: z.string().optional(),
    budgetRange: z.string().optional(),
    qualityStandard: z.string().optional(),
    contactPreference: z.enum(["EMAIL", "PHONE", "WHATSAPP", "PANEL"]).optional(),
    message: z.string().min(10),
    requirement: z.string().optional(),
    userApproved: z.boolean().refine((v) => v === true, { message: USER_APPROVAL_MSG }).describe("Kullanıcı toplu teklif gönderimini onayladıysa true"),
  },
  WRITE_APPROVAL_ANNOTATIONS,
  async ({ userApproved: _approved, ...rest }) => {
    const data = await callApi("/api/quotes/batch", {
      method: "POST",
      body: JSON.stringify({ ...rest, source: "MCP" }),
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "firma_delete_company",
  "Hatalı veya istenmeyen bir firma kaydını claimToken veya FIRMANEX_AUTH_TOKEN (sahip/admin oturumu) ile siler.",
  {
    slug: z.string(),
    claimToken: z.string().optional(),
  },
  DESTRUCTIVE_ANNOTATIONS,
  async ({ slug, claimToken }) => {
    const headers: Record<string, string> = {};
    if (claimToken) headers["x-claim-token"] = claimToken;
    if (process.env.FIRMANEX_ADMIN_KEY) headers["x-admin-key"] = process.env.FIRMANEX_ADMIN_KEY;
    const data = await callApi(`/api/companies/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers,
    });
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  },
);

server.tool(
  "osb_search",
  "Türkiye genelindeki Organize Sanayi Bölgeleri (GOSB, İTOSB, İkitelli OSB, OSTİM, Bursa OSB, Başpınar OSB vb.) içindeki üretici ve sanayi firmalarını arar.",
  {
    osb: z.string().optional().describe("OSB adı veya slug (örn: gebze-osb, ikitelli-osb, ostim)"),
    city: z.string().optional().describe("İl adı veya slug"),
    sector: z.string().optional().describe("Sektör slug"),
    q: z.string().optional().describe("Ürün/hizmet veya firma adı filtresi"),
    verifiedOnly: z.boolean().optional(),
    limit: z.number().int().min(1).max(50).optional(),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => callRemoteMcpTool("osb_search", args),
);

server.tool(
  "market_statistics",
  "FirmaNex canlı dizin istatistiklerini döndürür: toplam firma, doğrulanmış firma, il/sektör yoğunluğu ve OSB özetleri.",
  {
    sector: z.string().optional().describe("Belirli sektör filtresi"),
    city: z.string().optional().describe("Belirli il filtresi"),
    includeOsb: z.boolean().optional().describe("OSB dağılım özetini dahil et"),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => callRemoteMcpTool("market_statistics", args),
);

server.tool(
  "rfq_status",
  "Gönderilen bir B2B teklif talebinin (RFQ) durumunu ve varsa tedarikçi yanıtını requesterEmail veya firma sahip yetkisiyle sorgular.",
  {
    quoteId: z.string().min(4).describe("Teklif talebi ID değeri"),
    requesterEmail: z.string().email().optional().describe("Teklifi gönderen alıcı e-posta adresi"),
    claimToken: z.string().optional().describe("Firma sahip anahtarı"),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => callRemoteMcpTool("rfq_status", args),
);

server.tool(
  "firma_verify",
  "Bir firmanın doğrulama seviyesini, DNS TXT / .well-known doğrulama hedeflerini ve OSB/güven kanıtlarını salt-okunur olarak inceler.",
  {
    slug: z.string().min(2).describe("Firma URL slug değeri"),
  },
  READ_ONLY_ANNOTATIONS,
  async (args) => callRemoteMcpTool("firma_verify", args),
);

const MCP_RESOURCES = [
  { key: "sectors", uri: "firma://sectors", title: "40 Ana Sektör Kataloğu" },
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
