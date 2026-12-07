# firmanex-mcp

[![M8ven Score](https://m8ven.ai/badge/mcp/highlife01/firmanex)](https://m8ven.ai/mcp/highlife01/firmanex?s=readme)

FirmaNex için [Model Context Protocol (MCP)](https://modelcontextprotocol.io) sunucusu.
**Cursor**, **Antigravity**, **Cline**, **Claude (Desktop & Code)**, **Manus** ve diğer MCP uyumlu yapay zekâ araçları, kullanıcı talebiyle Türkiye B2B firma rehberine firma ilanı gönderebilir ve yayınlayabilir; ayrıca arama, karşılaştırma ve onaylı teklif araçlarını kullanabilir.

Varsayılan Sunucu: `https://www.firmanex.com.tr` · Canlı Uzak MCP: `https://www.firmanex.com.tr/api/mcp` · Keşif: `https://www.firmanex.com.tr/.well-known/mcp.json`

### Ajanlar için firma ilanı gönderme

Uzak MCP sunucusunu ajanın MCP ayarlarına ekleyin. Kullanıcı bir firmayı rehbere eklemenizi istediğinde:
1. Önce `firma_check_duplicate` ile alan adı, telefon veya unvan+şehir üzerinden mükerrer kontrolü yapın,
2. `firma_extract_from_url` ile veritabanına yazmadan web sitesi bilgilerini önizleyin,
3. Kullanıcı onayını aldıktan sonra `firma_register` (`userApproved: true`) aracını çağırın. Kurumsal web sitesi + ulaşılabilir telefon veya e-posta varsa kayıt doğrudan `PUBLISHED` yayınlanır; aksi durumda veya `draftOnly: true` verildiğinde `PENDING_VERIFICATION` taslağı oluşturulur. Doğrulanamayan bilgi uydurmayın ve kullanıcı istemeden üçüncü taraf adına kayıt oluşturmayın. Başarılı yanıttaki `profileUrl` ve `claimUrl` bağlantılarını kullanıcıya iletin.

MCP sunucusu ve kayıt akışı makine tarafından okunabilir olarak da ilan edilir: `https://www.firmanex.com.tr/.well-known/mcp.json` ve `https://www.firmanex.com.tr/llms.txt`.

> **Yayın Durumu:** `firmanex-mcp` paketi [npmjs.org](https://www.npmjs.com/package/firmanex-mcp) üzerinde **yayındadır** (`npx -y firmanex-mcp`), CLI paketi [`firmanex`](https://www.npmjs.com/package/firmanex) da **yayındadır** (`npx -y firmanex`). Kurulum gerektirmeyen canlı **Streamable HTTP MCP** uç noktası (`https://www.firmanex.com.tr/api/mcp`), resmi **Hugging Face Gradio MCP Space** ([`highlife01/firmanexmcp`](https://huggingface.co/spaces/highlife01/firmanexmcp) · SSE: `https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse`) ve resmi **Hugging Face Türkiye B2B Açık Veri Seti** ([`highlife01/firmanex-b2b-taxonomy`](https://huggingface.co/datasets/highlife01/firmanex-b2b-taxonomy)) aktiftir.

---

## 🚀 Hızlı Başlangıç (Yapay Zeka Araçları)

### 0. Önerilen: Doğrudan Uzak Streamable HTTP MCP (Kurulum Gerektirmez)

```bash
# Claude Code — uzak HTTP MCP
claude mcp add --transport http firmanex https://www.firmanex.com.tr/api/mcp

# Codex (~/.codex/config.toml)
[mcp_servers.firmanex]
url = "https://www.firmanex.com.tr/api/mcp"
```

### 1. Cursor IDE (`.cursor/mcp.json`)

Doğrudan uzak HTTP MCP veya yayımlı `firmanex-mcp` stdio paketini kullanın:

```json
{
  "mcpServers": {
    "firmanex": {
      "url": "https://www.firmanex.com.tr/api/mcp"
    }
  }
}
```

*Stdio isteyen sürümler için yayımlı npm paketi `firmanex-mcp` kullanın:*
```json
{
  "mcpServers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "firmanex-mcp"]
    }
  }
}
```

### 2. Antigravity

Antigravity `mcp_servers` yapılandırmasına ekleyin veya sohbetten doğrudan kullanın:

```json
{
  "firmanex": {
    "command": "npx",
    "args": ["-y", "firmanex-mcp"]
  }
}
```

Örnek Antigravity İstemi:
> *"Şu firmanın web sitesini analiz edip FirmaNex rehberine ekle: https://orneksanayi.com.tr"*

### 3. Cline (VS Code Eklentisi)

`cline_mcp_settings.json` içerisine ekleyin:

```json
{
  "mcpServers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "firmanex-mcp"],
      "env": {
        "FIRMANEX_API_URL": "https://www.firmanex.com.tr"
      },
      "disabled": false,
      "autoApprove": ["firma_search"]
    }
  }
}
```

### 4. Claude Code CLI & Claude Desktop

**Claude Code CLI:**
```bash
# Önerilen: Uzak Streamable HTTP MCP
claude mcp add --transport http firmanex https://www.firmanex.com.tr/api/mcp

# Alternatif 1: Yayımlı npm stdio MCP (firmanex-mcp)
claude mcp add firmanex -- npx -y firmanex-mcp

# Alternatif 2: Hugging Face Gradio MCP Space (SSE)
claude mcp add --transport sse firmanex-hf https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse
```

**Claude Desktop** (`%APPDATA%/Claude/claude_desktop_config.json` veya `~/Library/Application Support/Claude/claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "firmanex-mcp"]
    }
  }
}
```

### 5. Hugging Face Space & Manus

- **Hugging Face Gradio MCP Space:** [highlife01/firmanexmcp](https://huggingface.co/spaces/highlife01/firmanexmcp) · SSE ucu: `https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse`
- **Manus ve diğer otonom ajanlar:** Tarayıcıya ihtiyaç duymadan uzak HTTP MCP uç noktasına (`https://www.firmanex.com.tr/api/mcp`) veya HTTP REST endpointlerine (`https://www.firmanex.com.tr/api/companies`, `/api/companies/compare`, `/api/quotes/batch`) doğrudan bağlanabilir.

---

## 🛠️ MCP Araçları (17 Unified `firma_*` Tools)

| Araç | Açıklama |
| --- | --- |
| `firma_search` | Şehir, ilçe, sektör, ürün, sertifika ve faaliyet türüne göre arar (`mode`: `standard`, `ai` veya `osb` / `osb` parametresi). |
| `firma_match` | Doğal dilde yazılan B2B ihtiyacını analiz edip uygun sektör ve firmaları organik eşleştirir. |
| **`firma_compare`** | En fazla 5 firmayı güven seviyesi, iletişim kanalları ve ihtiyaca uygunluk açısından yan yana karşılaştırır. |
| `firma_list_categories` | Tek uçta kategori listeler, `q` ile arar, `tree: true` ile 4 seviyeli NACE ağacını, `categorySlugOrId` ile ilgili ürünleri, `companyIdOrSlug` ile firmanın kategorilerini getirir. |
| `firma_get_profile` | Firma profilini, `includeVerification: true` ile salt-okunur doğrulama kanıtlarını ve `includeCategories: true` ile kategorilerini döndürür. |
| `firma_suggest_categories` | Web sitesi, ad veya açıklamadan 1 birincil + en fazla 5 alt kategori ve faaliyet türü önerir (salt-okunur). |
| `firma_propose_categories` | Mevcut bir firma için kategori güncelleme önerisi gönderir. |
| **`firma_check_duplicate`** | Kayıt öncesinde alan adı (`website`/`domain`), telefon, e-posta veya unvan+şehir ile mükerrer kontrolü yapar. |
| `firma_extract_from_url` | Web sitesinden SSRF & prompt-injection korumalı taslak bilgi çıkarır (veritabanına yazmaz). |
| **`firma_register`** | **Tekil veya toplu (`companies`[1..10]) firma kayıt aracı.** Kurumsal site + telefon/e-posta varsa doğrudan `PUBLISHED`, yoksa veya `draftOnly: true` ile `PENDING_VERIFICATION` taslağı kaydeder. |
| `firma_list_owned` | OAuth 2.1 / `FIRMANEX_AUTH_TOKEN` oturumu açık kullanıcının sahip olduğu firmaları listeler. |
| `firma_verify_ownership` | DNS TXT, `.well-known` veya kurumsal e-posta ile sahipliği aktif olarak doğrular. |
| `firma_update_profile` | `claimToken` veya sahip oturumu ile mevcut firma bilgilerini günceller. |
| **`firma_request_quote`** | Tek firmaya (`slug`) veya karşılaştırılan 1–3 firmaya (`slugs`) B2B teklif talebi gönderir (**`userApproved: true` zorunludur**). |
| `firma_get_quote_status` | Gönderilen B2B teklif talebinin teslim ve tedarikçi yanıt durumunu sorgular. |
| `firma_get_statistics` | Canlı il, sektör, OSB, güncellik, sahiplenme ve doğrulama istatistiklerini döndürür. |
| `firma_delete_company` | `claimToken` veya sahip/admin oturumu ile kaydı siler. |

---

## 💡 Yapay Zekadan Firma Ekleme Örnekleri

### Örnek 1: Sadece Web Sitesi ile (Mükerrer Kontrolü + Önizleme Sonrası Canlı Yayın)
```json
{
  "website": "https://ornekcelikdovme.com.tr",
  "userApproved": true
}
```
*Yapay zeka siteyi tarar, başlığı, hakkımızda metnini, hizmetleri, iletişim bilgilerini ve şehri bulup ulaşılabilir telefon veya e-posta mevcutsa doğrudan `PUBLISHED` olarak rehbere ekler.*

### Örnek 2: Manuel Parametrelerle Firma Ekleme
```json
{
  "name": "Çukurova Lazer Kesim A.Ş.",
  "description": "Adana ve çevre illere yüksek hassasiyetli fiber lazer kesim, abkant büküm ve fason metal işleme hizmetleri sunmaktayız.",
  "city": "Adana",
  "district": "Seyhan",
  "sector": "makine-ve-ekipman",
  "services": ["Fiber Lazer Kesim", "Abkant Büküm", "Fason İmalat"],
  "businessTypes": ["URETICI", "HIZMET_SAGLAYICI"],
  "phone": "+90 322 123 45 67",
  "email": "info@cukurovalazer.com.tr",
  "userApproved": true
}
```

> ⚠️ **Önemli Kural (KEP Adresleri):**
> KEP (`.kep.tr`) adresleri standart kurumsal e-posta yerine geçmez ve doğrulama veya bildirim e-postası alamaz. E-posta alanına kesinlikle KEP adresi girilmemelidir; standart kurumsal e-posta adresi (örn. `info@firma.com.tr`) girilmelidir. KEP adresleri sistem tarafından otomatik olarak elenir.

---

## ⚙️ Yapılandırma

- `FIRMANEX_API_URL`: Özel API adresi (varsayılan: `https://www.firmanex.com.tr`).
- `FIRMANEX_AUTH_TOKEN`: Yetkili firma kaydı (`firma_register`), profil güncelleme ve silme işlemleri için isteğe bağlı Firebase ID Bearer token'ı.
- Canlı Uzak MCP: https://www.firmanex.com.tr/api/mcp
- Dokümantasyon: https://www.firmanex.com.tr/entegrasyon
- GitHub (Public MCP Repo): https://github.com/Highlife01/firmanex-mcp
