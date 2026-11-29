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
    throw new Error(redact(rawMsg));
  }
  if (!isRecord(data)) throw new Error("FirmaNex API beklenen nesne yanıtını döndürmedi.");
  return data as T;
}

export interface RegistrationResponse {
  [key: string]: unknown;
  company: { slug: string; name: string; cityName: string; sectorName: string; status: string; aiConfidence: number | null };
  claimToken: string;
  verificationToken: string;
  profileUrl: string;
  claimUrl: string;
  verificationInstructions: { dnsTxt: string; wellKnown: string; emailDomain: string };
}

export function assertRegistrationResponse(data: unknown): asserts data is RegistrationResponse {
  const company = isRecord(data) && isRecord(data.company) ? data.company : null;
  const instructions = isRecord(data) && isRecord(data.verificationInstructions) ? data.verificationInstructions : null;
  if (!isRecord(data) || !company || !instructions ||
      !["slug", "name", "cityName", "sectorName", "status"].every((key) => typeof company[key] === "string" && Boolean(company[key])) ||
      !["claimToken", "verificationToken", "profileUrl", "claimUrl"].every((key) => typeof data[key] === "string" && Boolean(data[key])) ||
      !["dnsTxt", "wellKnown", "emailDomain"].every((key) => typeof instructions[key] === "string")) {
    throw new Error("FirmaNex API kayıt bilgilerini döndürmedi. Yeniden göndermeden önce rehberde kaydı kontrol edin.");
  }
}
