# firmanex-mcp

[![M8ven Score](https://m8ven.ai/badge/mcp/highlife01/firmanex)](https://m8ven.ai/mcp/highlife01/firmanex?s=readme)

FirmaNex için [Model Context Protocol (MCP)](https://modelcontextprotocol.io) sunucusu.
**Cursor**, **Antigravity**, **Cline**, **Claude (Desktop & Code)**, **Manus** ve diğer MCP uyumlu yapay zekâ araçları, kullanıcı talebiyle Türkiye B2B firma rehberine firma ilanı gönderebilir ve yayınlayabilir; ayrıca arama, karşılaştırma ve onaylı teklif araçlarını kullanabilir.

Varsayılan Sunucu: `https://www.firmanex.com.tr` · Canlı Uzak MCP: `https://www.firmanex.com.tr/api/mcp` · Keşif: `https://www.firmanex.com.tr/.well-known/mcp.json`

### Ajanlar için firma ilanı gönderme

Uzak MCP sunucusunu ajanın MCP ayarlarına ekleyin. Kullanıcı bir firmayı rehbere eklemenizi istediğinde `firma_extract_from_url` ile web sitesi bilgilerini önizleyin, firma bilgilerini doğrulayın ve `firma_register` aracını kullanın. Bu araç varsayılan olarak kaydı doğrudan `PUBLISHED` durumunda yayınlar; taslak için `firma_create_draft` veya `draftOnly: true` kullanın. Bilgi uydurmayın ve kullanıcı istemeden üçüncü taraf adına kayıt oluşturmayın. Başarılı yanıttaki `profileUrl` ve `claimUrl` bağlantılarını kullanıcıya iletin.

MCP sunucusu ve kayıt akışı makine tarafından okunabilir olarak da ilan edilir: `https://www.firmanex.com.tr/.well-known/mcp.json` ve `https://www.firmanex.com.tr/llms.txt`.

> **Yayın Durumu:** `firmanex-mcp` paketi [npmjs.org](https://www.npmjs.com/package/firmanex-mcp) üzerinde **yayındadır** (`npx -y firmanex-mcp`), CLI paketi [`firmanex`](https://www.npmjs.com/package/firmanex) da **yayındadır** (`npx -y firmanex`). Kurulum gerektirmeyen canlı **Streamable HTTP MCP** uç noktası (`https://www.firmanex.com.tr/api/mcp`) ve **Hugging Face Gradio MCP Space** ([`highlife01/firmanexmcp`](https://huggingface.co/spaces/highlife01/firmanexmcp) · SSE: `https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse`) de aktiftir.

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

## 🛠️ MCP Araçları (26 Tools)

| Araç | Açıklama |
| --- | --- |
| `firma_search` | Şehir, ilçe, sektör, faaliyet türü ve anahtar kelimeye göre arama yapar. |
| `firma_search_b2b_ai` | Tedarikçi tipi, kategori ve doğrulama kanıtlarına göre AI ağırlıklı B2B tedarikçi araması yapar. |
| `firma_match_ai` | Doğal dilde yazılan B2B ihtiyacını analiz edip uygun firmaları eşleştirir (sponsor ağırlığı olmadan organik sıralama). |
| **`firma_compare`** | En fazla 5 firmayı güven seviyesi, iletişim kanalları, sektör/kategori ve ihtiyaca uygunluk açısından yan yana karşılaştırır. |
| `firma_get_profile` | Firma slug değerine göre profil detaylarını ve güven profilini döndürür. |
| **`firma_check_duplicate`** | Kayıt öncesinde alan adı (`website`/`domain`), telefon veya unvan+şehir ile mükerrer firma kontrolü yapar. |
| `firma_extract_from_url` | Web sitesinden SSRF & prompt-injection korumalı taslak bilgi çıkarır (veritabanına kaydetmez). |
| **`firma_register`** | **Yetkili firma kayıt aracı.** Mükerrer kontrolüyle web sitesi taranarak veya manuel parametrelerle firma oluşturur; OAuth Bearer / `FIRMANEX_AUTH_TOKEN` verildiğinde hesaba bağlar. |
| **`firma_bulk_register`** | Açık kullanıcı onayı (`userApproved: true`) ile 1–10 firmayı tek seferde mükerrer kontrolü yaparak kaydeder. |
| `firma_create_draft` | `firma_register` için taslak odaklı (`PENDING_VERIFICATION`) eşdeğer araç. |
| `firma_verify_ownership` | DNS TXT veya `.well-known` ile alan adı doğrular; e-posta rozeti doğrulanmış oturum gerektirir. |
| `firma_update_profile` | `claimToken` veya sahip oturumu ile mevcut firma bilgilerini günceller. |
| **`firma_request_quote`** | Canlıdaki bir firmaya B2B teklif talebi iletir (**açık kullanıcı onayı `userApproved: true` zorunludur**). |
| **`firma_request_batch_quote`** | Karşılaştırılan 1–3 firmaya toplu teklif talebi gönderir (**açık kullanıcı onayı `userApproved: true` zorunludur**). |
| `firma_delete_company` | `claimToken` veya sahip/admin oturumu ile hatalı kaydı siler. |
| `firma_list_categories` | 40 ana sektör ve 594+ alt kategoriyi TR/EN/AR isimleri, NACE kodları ve opsiyonel firma sayılarıyla listeler. |
| `category_search` | NACE uyumlu 40 sektör ve 594+ alt kategori içinde arama yapar. |
| `category_get_tree` | 4 seviyeli tam NACE kategori ağacını ve faaliyet türlerini (`BUSINESS_TYPES`) döndürür. |
| `category_suggest_for_company` | Firma web sitesi, adı, açıklaması veya hizmetlerinden 1 birincil + en fazla 5 alt kategori ve faaliyet türü önerir. |
| `company_get_categories` | Bir firmanın birincil kategorisini, ek alt kategorilerini ve faaliyet türlerini getirir. |
| `company_propose_categories` | Mevcut bir firma için kategori güncelleme önerisi gönderir (yetkisiz istekler moderasyon kuyruğuna alınır). |
| `category_get_related_services` | Belirli bir kategoriye ait ticari ürün ve hizmet etiketlerini getirir. |
| `osb_search` | Organize Sanayi Bölgeleri (GOSB, İTOSB, İkitelli OSB, OSTİM vb.) içindeki sanayi firmalarını arar. |
| `market_statistics` | Canlı il, sektör, OSB, güncellik, sahiplenme ve doğrulama istatistiklerini döndürür. |
| `rfq_status` | Gönderilen B2B teklif talebinin durumunu ve tedarikçi yanıtını yetkili sorgulamayla döndürür. |
| `firma_verify` | Bir firmanın doğrulama seviyesini, DNS TXT / `.well-known` hedeflerini ve güven kanıtlarını salt-okunur inceler. |

---

## 💡 Yapay Zekadan Firma Ekleme Örnekleri

### Örnek 1: Sadece Web Sitesi ile (Otomatik Çıkarım & Canlı Yayın)
```json
{
  "website": "https://ornekcelikdovme.com.tr"
}
```
*Yapay zeka siteyi tarar, başlığı, hakkımızda metnini, hizmetleri, iletişim bilgilerini ve şehri bulup doğrudan `PUBLISHED` olarak rehbere ekler.*

### Örnek 2: Manuel Parametrelerle Firma Ekleme
```json
{
  "name": "Çukurova Lazer Kesim A.Ş.",
  "description": "Adana ve çevre illere yüksek hassasiyetli fiber lazer kesim, abkant büküm ve fason metal işleme hizmetleri sunmaktayız.",
  "city": "Adana",
  "district": "Seyhan",
  "sector": "makine-sanayi",
  "services": ["Fiber Lazer Kesim", "Abkant Büküm", "Fason İmalat"],
  "businessTypes": ["URETICI", "HIZMET_SAGLAYICI"],
  "phone": "+90 322 123 45 67",
  "email": "info@cukurovalazer.com.tr"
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
