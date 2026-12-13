import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { normalizeApiBaseUrl, requestApi } from "./api.js";

interface StoredMcpAuthSession {
  apiUrl?: string;
  clientId?: string;
  accessToken?: string;
  refreshToken?: string;
  scope?: string;
  expiresAt?: number;
}

function getAuthStorePath(): string {
  const fromEnv = process.env.FIRMANEX_AUTH_STORE?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  return path.join(os.homedir(), ".firmanex", "auth.json");
}

function readAuthStore(filePath: string): Record<string, StoredMcpAuthSession> {
  if (!fs.existsSync(filePath)) return {};
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredMcpAuthSession>;
  } catch {
    return {};
  }
}

/**
 * Reads an existing OAuth 2.1 session written by `firmanex login` and refreshes
 * expired access tokens transparently when `FIRMANEX_AUTH_TOKEN` is unset.
 */
export async function resolveStoredMcpAuthToken(apiUrl: string): Promise<string | undefined> {
  if (process.env.FIRMANEX_NO_AUTH_STORE === "1") return undefined;
  const filePath = getAuthStorePath();
  if (!fs.existsSync(filePath)) return undefined;

  const key = normalizeApiBaseUrl(apiUrl);
  const store = readAuthStore(filePath);
  const entry = store[key];
  if (!entry || typeof entry.accessToken !== "string") return undefined;

  const expiresAt = typeof entry.expiresAt === "number" ? entry.expiresAt : 0;
  if (expiresAt - 60_000 > Date.now()) {
    return entry.accessToken;
  }

  if (!entry.refreshToken || !entry.clientId) return undefined;

  try {
    const refreshed = (await requestApi(
      key,
      "/api/oauth/token",
      {
        method: "POST",
        body: JSON.stringify({
          grant_type: "refresh_token",
          client_id: entry.clientId,
          refresh_token: entry.refreshToken,
        }),
      },
      { timeoutMs: 12_000, userAgent: "firmanex-mcp/0.3.4" },
    )) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };
    if (!refreshed.access_token) return undefined;
    const expiresInSec =
      typeof refreshed.expires_in === "number" && refreshed.expires_in > 0
        ? refreshed.expires_in
        : 3600;
    store[key] = {
      apiUrl: key,
      clientId: entry.clientId,
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token ?? entry.refreshToken,
      scope: refreshed.scope ?? entry.scope,
      expiresAt: Date.now() + expiresInSec * 1000,
    };
    fs.writeFileSync(filePath, `${JSON.stringify(store, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    return refreshed.access_token;
  } catch {
    return undefined;
  }
}
