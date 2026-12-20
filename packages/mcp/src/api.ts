export function normalizeApiBaseUrl(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); }
  catch { throw new Error("Geçerli bir FirmaNex API adresi girin."); }
  const loopback = ["localhost", "[::1]"].includes(url.hostname) || /^127\.(?:\d{1,3}\.){2}\d{1,3}$/.test(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) || url.username || url.password || /[?#]/.test(url.href)) {
    throw new Error("API adresi HTTPS kullanmalı; yerel geliştirmede HTTP localhost kullanılabilir. Kullanıcı bilgisi, sorgu veya bölüm işareti eklemeyin.");
  }
  return url.toString().replace(/\/+$/, "");
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class FirmaNexApiError extends Error {
  readonly status: number;
  readonly payload: Record<string, unknown> | null;

  constructor(message: string, status: number, payload: Record<string, unknown> | null = null) {
    super(message);
    this.name = "FirmaNexApiError";
    this.status = status;
    this.payload = payload;
  }
}

export async function requestApi<T = Record<string, unknown>>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  options: { fetchImpl?: typeof fetch; timeoutMs?: number; userAgent?: string } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.userAgent) headers.set("User-Agent", options.userAgent);
  const auth = headers.get("authorization");
  const authSecret = auth?.replace(/^Bearer\s+/i, "").trim();
  const secrets = [
    headers.get("x-claim-token"),
    headers.get("x-admin-key"),
    auth,
    authSecret,
  ].filter((v): v is string => Boolean(v));
  if (typeof init.body === "string") {
    try {
      const body: unknown = JSON.parse(init.body);
      if (isRecord(body)) for (const key of ["claimToken", "adminKey"]) {
        if (typeof body[key] === "string" && body[key]) secrets.push(body[key]);
      }
    } catch { /* Some endpoints may accept non-JSON bodies. */ }
  }
  const redact = (message: string) => secrets.reduce((text, secret) => text.split(secret).join("[gizli]"), message).slice(0, 500);
  const signal = init.signal ?? AbortSignal.timeout(options.timeoutMs ?? 45_000);
  let response: Response;
  let data: unknown;
  try {
    response = await (options.fetchImpl ?? fetch)(`${normalizeApiBaseUrl(baseUrl)}${path}`, {
      ...init, headers, redirect: "error", signal,
    });
    try { data = await response.json(); }
    catch (error) {
      if (signal.aborted) throw error;
      throw new Error(`FirmaNex API geçerli JSON döndürmedi (HTTP ${response.status}).`);
    }
  } catch (error) {
    if (signal.aborted || (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))) {
      throw new Error("FirmaNex isteği zaman aşımına uğradı. Yeniden göndermeden önce işlem durumunu kontrol edin.");
    }
    if (error instanceof Error && error.message.startsWith("FirmaNex API geçerli JSON")) throw error;
    throw new Error("FirmaNex API bağlantısı kurulamadı. Adresi ve bağlantınızı kontrol edin; yönlendirmeler kabul edilmez.");
  }
  if (!response.ok || (isRecord(data) && data.ok === false)) {
    const rpcErrMsg =
      isRecord(data) && isRecord(data.error) && typeof data.error.message === "string"
        ? data.error.message
        : null;
    const rawMsg =
      isRecord(data) && typeof data.error === "string"
        ? data.error
        : rpcErrMsg ?? `API hatası: HTTP ${response.status}`;
    throw new FirmaNexApiError(redact(rawMsg), response.status, isRecord(data) ? data : null);
  }
  if (!isRecord(data)) throw new Error("FirmaNex API beklenen nesne yanıtını döndürmedi.");
  return data as T;
}

export interface RegistrationResponse {
  [key: string]: unknown;
  company: { slug: string; name: string; cityName: string; sectorName: string; status: string; aiConfidence: number | null };
  claimToken?: string;
  verificationToken?: string;
  profileUrl: string;
  claimUrl?: string;
  verificationInstructions?: { dnsTxt: string; wellKnown: string; emailDomain: string };
}

export function assertRegistrationResponse(data: unknown): asserts data is RegistrationResponse {
  const company = isRecord(data) && isRecord(data.company) ? data.company : null;
  const instructions = isRecord(data) && isRecord(data.verificationInstructions) ? data.verificationInstructions : null;
  // OAuth callers with companies:write (without ownership:verify) validly receive claimUrl without secret tokens.
  const hasOwnershipSecrets =
    isRecord(data) &&
    (data.claimToken !== undefined || data.verificationToken !== undefined);
  const hasInvalidClaimUrl =
    isRecord(data) &&
    data.claimUrl !== undefined &&
    (typeof data.claimUrl !== "string" || !data.claimUrl.trim());
  if (!isRecord(data) || !company ||
      !["slug", "name", "cityName", "sectorName", "status"].every((key) => typeof company[key] === "string" && Boolean(company[key])) ||
      typeof data.profileUrl !== "string" || !Boolean(data.profileUrl) ||
      hasInvalidClaimUrl ||
      (hasOwnershipSecrets &&
        (!instructions ||
          !["claimToken", "verificationToken", "claimUrl"].every((key) => typeof data[key] === "string" && Boolean(data[key])) ||
          !["dnsTxt", "wellKnown", "emailDomain"].every((key) => typeof instructions[key] === "string")))) {
    throw new Error("FirmaNex API kayıt bilgilerini döndürmedi. Yeniden göndermeden önce rehberde kaydı kontrol edin.");
  }
}

export const REGISTRATION_DECLINED_MSG =
  "Kullanıcı işlemi onaylamadı (userApproved: false).";

export const SINGLE_REGISTRATION_APPROVAL_MSG =
  "Kullanıcı onayı zorunludur: Firma kaydı oluşturmadan önce kullanıcıya firma adı, şehir, sektör ve iletişim özetini gösterip açık onay alın; ardından userApproved: true gönderin.";

export const BULK_REGISTRATION_APPROVAL_MSG =
  "Kullanıcı onayı zorunludur: Toplu firma kaydı başlatmadan önce kullanıcıya eklenecek firma listesini gösterip açık onay (userApproved: true) alın.";

export function assertFirmaRegisterApproval(args: {
  companies?: unknown;
  userApproved?: unknown;
}): void {
  if (args.userApproved === false) {
    throw new Error(REGISTRATION_DECLINED_MSG);
  }
  if (args.userApproved !== true) {
    if (Array.isArray(args.companies) && args.companies.length > 0) {
      throw new Error(BULK_REGISTRATION_APPROVAL_MSG);
    }
    throw new Error(SINGLE_REGISTRATION_APPROVAL_MSG);
  }
}

export interface RemoteMcpCallResult {
  [key: string]: unknown;
  content: Array<{ type: "text"; text: string } | Record<string, unknown>>;
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

/**
 * Preserves the full remote MCP CallToolResult (`content[]`, `isError`, `structuredContent`, `_meta`)
 * across the stdio bridge so remote tool errors and rich responses are never flattened into success.
 */
export function normalizeRemoteToolResult(
  toolName: string,
  rpc: {
    result?: unknown;
    error?: { message?: string };
  },
): RemoteMcpCallResult {
  if (rpc.error) {
    throw new Error(rpc.error.message ?? `MCP aracı başarısız: ${toolName}`);
  }
  const rawResult = isRecord(rpc.result) ? rpc.result : {};
  const rawContent = Array.isArray(rawResult.content)
    ? rawResult.content.filter((item): item is Record<string, unknown> => isRecord(item))
    : [];

  const content =
    rawContent.length > 0
      ? rawContent
      : [{ type: "text" as const, text: JSON.stringify(rawResult, null, 2) }];

  const out: RemoteMcpCallResult = { content };
  if (typeof rawResult.isError === "boolean") {
    out.isError = rawResult.isError;
  }
  if (isRecord(rawResult.structuredContent)) {
    out.structuredContent = rawResult.structuredContent;
  }
  if (isRecord(rawResult._meta)) {
    out._meta = rawResult._meta;
  }
  return out;
}
