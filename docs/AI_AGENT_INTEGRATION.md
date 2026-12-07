# FirmaNex Yapay Zeka Ajanları Entegrasyon Rehberi
## Cursor · Antigravity · Cline · Claude (Code & Desktop) · Manus

FirmaNex, Türkiye genelindeki B2B firmalarını yapay zekâ çağına taşıyan AI-native bir firma rehberidir. Bu doküman; **Cursor**, **Antigravity**, **Cline**, **Claude**, **Codex** ve **Manus** gibi yapay zekâ ajanlarının tarayıcıya girmeden standart **Model Context Protocol (MCP)** ve HTTP API üzerinden firma araması (`firma_search`, `firma_match`), karşılaştırması (`firma_compare`), yetkili firma kaydı oluşturması (`firma_register` + sahiplik doğrulaması) ve açık kullanıcı onayı (`userApproved: true`) ile tekli/toplu teklif istemesi (`firma_request_quote`) için hazırlanmıştır.

> **Canlı Uzak MCP, Resmi Registry & NPM Paket Durumu:**
> - **Canlı Uzak Streamable HTTP MCP (17 Birleşik Araç + ChatGPT Apps SDK Widgets + OAuth 2.1):** `https://www.firmanex.com.tr/api/mcp` (keşif: `https://www.firmanex.com.tr/.well-known/mcp.json`)
> - **Resmi MCP Registry:** `io.github.Highlife01/firmanex` (`https://registry.modelcontextprotocol.io`)
> - **NPM Paketleri:** CLI `firmanex` (`0.2.2`) ve stdio MCP `firmanex-mcp` (`npx -y firmanex-mcp`, `0.3.4`).
> - **Resmi Hugging Face MCP Space:** `https://huggingface.co/spaces/highlife01/firmanexmcp` (`https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse`).
> - **Resmi Hugging Face Açık B2B Veri Seti (CC-BY-4.0):** `https://huggingface.co/datasets/highlife01/firmanex-b2b-taxonomy` (birincil canlı JSON/JSONL API: `https://www.firmanex.com.tr/api/datasets/b2b-taxonomy`).

---

## 1. Hangi Araç Hangi Protokolü Kullanır?

| Yapay Zeka Aracı | MCP Desteği | CLI / HTTP Desteği | En Hızlı Tarayıcısız Bağlantı Yolu |
| --- | --- | --- | --- |
| **Cursor** | ✅ Uzak HTTP / `mcp-remote` | ✅ Terminal | `url: "https://www.firmanex.com.tr/api/mcp"` |
| **Antigravity** | ✅ Stdio / Uzak HTTP | ✅ Terminal / Tool | `https://www.firmanex.com.tr/api/mcp` veya `npx -y firmanex-mcp` |
| **Cline (VS Code)** | ✅ Uzak HTTP / Stdio | ✅ Terminal | `https://www.firmanex.com.tr/api/mcp` veya `mcp-remote` |
| **Claude Code** | ✅ Uzak HTTP (`--transport http`) | ✅ Terminal | `claude mcp add --transport http firmanex https://www.firmanex.com.tr/api/mcp` |
| **Claude Desktop** | ✅ `mcp-remote` / Stdio | ❌ Yok | `npx -y mcp-remote https://www.firmanex.com.tr/api/mcp` |
| **Manus** | ✅ Uzak HTTP JSON-RPC | ✅ REST API POST | `POST https://www.firmanex.com.tr/api/mcp` veya `/api/companies` |

---

## 2. Kurulum ve Konfigürasyonlar

### A. Cursor IDE

`.cursor/mcp.json` dosyasında doğrudan canlı uzak HTTP MCP kullanın (kurulum gerektirmez):

```json
{
  "mcpServers": {
    "firmanex": {
      "url": "https://www.firmanex.com.tr/api/mcp"
    }
  }
}
```

*Stdio veya monorepo içi yerel geliştirme için (`FIRMANEX_AUTH_TOKEN` isteğe bağlı Bearer token):*
```json
{
  "mcpServers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://www.firmanex.com.tr/api/mcp"]
    }
  }
}
```
**Nasıl kullanılır?** Cursor Composer veya Chat penceresinde:
> *"Şu web sitesini analiz et ve FirmaNex rehberine ekle: https://kaburgaciyasar.com"*
> *(Cursor otomatik olarak `firma_register` aracını çağırır ve canlı profil bağlantısını sunar.)*

---

### B. Antigravity

Antigravity agent yapılandırmanıza yayınlı stdio MCP sunucusunu ekleyin:

```json
{
  "mcp_servers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "firmanex-mcp"],
      "env": {
        "FIRMANEX_API_URL": "https://www.firmanex.com.tr"
      }
    }
  }
}
```

Veya doğrudan uzak HTTP endpoint'ini kullanın:
`https://www.firmanex.com.tr/api/mcp`

---

### C. Cline (VS Code Eklentisi)

Cline ayarlarından MCP sekmesini açın veya `cline_mcp_settings.json` dosyasına ekleyin:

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
      "autoApprove": ["firma_register", "firma_search"]
    }
  }
}
```

---

### D. Claude Code CLI & Claude Desktop

**Claude Code CLI:**
```bash
# Önerilen: Kurulumsuz uzak Streamable HTTP MCP
claude mcp add --transport http firmanex https://www.firmanex.com.tr/api/mcp

# Alternatif 1: Yayımlı mcp-remote köprüsü ile
claude mcp add firmanex -- npx -y mcp-remote https://www.firmanex.com.tr/api/mcp

# Alternatif 2: Yayımlı firmanex-mcp stdio paketi ile
claude mcp add firmanex -- npx -y firmanex-mcp
```

**Claude Desktop:**
`%APPDATA%\Claude\claude_desktop_config.json` (Windows) veya `~/Library/Application Support/Claude/claude_desktop_config.json` (Mac):
```json
{
  "mcpServers": {
    "firmanex": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://www.firmanex.com.tr/api/mcp"]
    }
  }
}
```

---

### E. Manus

Manus otonom bir tarayıcı ve bash sandbox ortamında çalıştığı için tarayıcı açmadan şu iki yöntemle çalışır:

1. **Doğrudan Uzak MCP HTTP JSON-RPC Çağrısı (Önerilen):**
   ```bash
   curl -X POST https://www.firmanex.com.tr/api/mcp \
     -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
   ```
2. **Doğrudan REST API Çağrısı:**
   ```bash
   curl -X POST https://www.firmanex.com.tr/api/companies \
     -H "Content-Type: application/json" \
     -d '{"website": "https://hedef-firma.com.tr", "source": "API"}'
   ```

---

## 3. Firma Ekleme Yöntemleri

### Yöntem 1: Sadece Web Sitesi ile (Yapay Zeka Otomatik Çıkarımı)

Web sitesi URL'si verildiğinde FirmaNex web sitesini HTTP/HTTPS üzerinden tarar, HTML/meta etiketlerini ayrıştırır, sektörünü, şehrini, ilçesini, iletişim bilgilerini ve sunduğu ürün/hizmetleri tespit ederek profili oluşturur. Mükerrer kontrolü (`firma_check_duplicate`) ve kullanıcı onayı (`userApproved: true`) sonrasında `firma_register` çağrılır.

**MCP ile:**
```json
{
  "name": "firma_register",
  "arguments": {
    "website": "https://kazimbufe.com.tr",
    "userApproved": true
  }
}
```

**REST API ile:**
```bash
curl -X POST https://www.firmanex.com.tr/api/companies \
  -H "Content-Type: application/json" \
  -d '{"website": "https://kazimbufe.com.tr", "source": "API"}'
```

---

### Yöntem 2: Manuel Bilgilerle Firma Ekleme

Firma web sitesi olmasa veya eksik olsa bile ajanın doğrudan yapılandırılmış parametrelerle firma eklemesini sağlar.

**MCP ile:**
```json
{
  "name": "firma_register",
  "arguments": {
    "name": "Adana Hassas Torna Ltd. Şti.",
    "description": "Otomotiv ve savunma sanayiine yönelik CNC 5 eksen fason talaşlı imalat, kalıp ve prototip üretimi.",
    "city": "Adana",
    "district": "Seyhan",
    "sector": "makine-ve-endustriyel-ekipman",
    "services": ["5 Eksen CNC Freze", "Fason Talaşlı İmalat", "Kalıp Üretimi"],
    "businessTypes": ["URETICI", "HIZMET_SAGLAYICI"],
    "address": "Büyükdikili Mah. Küçük Sanayi Sitesi 12. Blok No:4, Seyhan / Adana",
    "phone": "+90 322 345 67 89",
    "email": "iletisim@adanahassistorna.com.tr",
    "userApproved": true
  }
}
```

**REST API ile:**
```bash
curl -X POST https://www.firmanex.com.tr/api/companies \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Adana Hassas Torna Ltd. Şti.",
    "description": "Otomotiv ve savunma sanayiine yönelik CNC 5 eksen fason talaşlı imalat, kalıp ve prototip üretimi.",
    "city": "Adana",
    "district": "Seyhan",
    "sector": "makine-ve-endustriyel-ekipman",
    "services": ["5 Eksen CNC Freze", "Fason Talaşlı İmalat", "Kalıp Üretimi"],
    "businessTypes": ["URETICI", "HIZMET_SAGLAYICI"],
    "address": "Büyükdikili Mah. Küçük Sanayi Sitesi 12. Blok No:4, Seyhan / Adana",
    "phone": "+90 322 345 67 89",
    "email": "iletisim@adanahassistorna.com.tr",
    "source": "API"
  }'
```

---

## 4. Önemli Kurallar ve Kısıtlamalar

### 🔒 KEP Adresleri Kuralı
> **UYARI:** `.kep.tr` uzantılı adresler (örn. `sirket@hs01.kep.tr`) standart e-posta protokolü üzerinden posta alamaz veya gönderemez. Bu nedenle **KEP adresleri hiçbir koşulda firmanın birincil e-posta adresi olarak kabul edilmez.**
> 
> Hem REST API hem de MCP katmanında `.kep.tr` adresleri otomatik olarak filtrelenir ve veritabanına yazılmaz. Firmaların yalnızca standart kurumsal e-postaları (örn. `info@firma.com`, `iletisim@firma.com.tr`) kabul edilir.

### 🌐 Canlı Yayın vs Taslak
- Varsayılan olarak eklenen ve yayın eşiğini karşılayan firmalar **doğrudan canlıya (`PUBLISHED`)** alınır ve arama sonuçlarında, şehir/sektör sayfalarında listelenir.
- Eğer onay bekleyen taslak olarak bırakmak isterseniz:
  - MCP: `"draftOnly": true`
  - REST API: `"draftOnly": true` parametresini kullanın.

### 🔑 Claim Token ve Rozet Linki
Her firma oluşturulduğunda sistem benzersiz bir `claimToken` üretir. Firma sahibi bu token ile `https://www.firmanex.com.tr/dogrula/<slug>?token=<claimToken>` veya `https://www.firmanex.com.tr/panel?claim=<slug>#sahiplen` sayfasından firma profilini kendi üzerine alabilir ve bilgilerini güncelleyebilir.

---

## 5. Doğrulanmış AI B2B Tedarikçi Arama API'si (Perplexity, ChatGPT Actions, Gemini, Claude)

Yapay zekâ sistemleri ve otonom ajanların Türkiye'deki doğrulanmış tedarikçileri filtrelemesi ve doğrudan teklif (RFQ) gönderebilmesi için standart REST ve MCP uç noktaları sunulmaktadır:

### A. REST AI Search API (`GET` ve `POST`):
```bash
# Doğal dil ile arama:
curl "https://www.firmanex.com.tr/v1/ai/search?q=Mersin'de+kırmızı+mercimek+ihracatçısı+bul"

# Yapılandırılmış filtreler ile arama:
curl -X POST https://www.firmanex.com.tr/v1/ai/search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "kırmızı mercimek",
    "city": "mersin",
    "businessType": "EXPORTER",
    "verifiedOnly": true,
    "limit": 5
  }'
```

**Standart JSON Yanıtı:**
- `query.detectedCity`: Tespit edilen il (örn: `mersin`)
- `query.detectedBusinessRoles`: Tespit edilen rol (örn: `IHRACATCI`)
- `results[].verification`: `tier` (DOMAIN_VERIFIED, EMAIL_VERIFIED), `proofs` (DNS TXT, web sitesi doğrulaması), `lastUpdated`
- `results[].businessRoles`: Ticari faaliyet türleri (`URETICI`, `IHRACATCI`, `HIZMET_SAGLAYICI`)
- `results[].products` & `results[].services`: Firmanın sunduğu gerçek ürün ve hizmetler
- `results[].rfq`: `directQuoteUrl` (teklif sayfası linki) ve `directRfqApiEndpoint` (doğrudan API teklif formu)
- `results[].matchReasons`: Eşleşme gerekçeleri

### B. MCP `firma_search` (`mode: "ai"`) Aracı:
```json
{
  "name": "firma_search",
  "arguments": {
    "mode": "ai",
    "query": "Mersin'de kırmızı mercimek ihracatçısı bul",
    "verifiedOnly": true,
    "limit": 5
  }
}
```

### C. MCP Karşılaştırma ve Kullanıcı Onaylı Teklif Akışı (`firma_compare`, `firma_request_quote`)

1. **Çoklu Firma Karşılaştırma (`firma_compare` veya `POST /api/companies/compare`):**
```json
{
  "name": "firma_compare",
  "arguments": {
    "slugs": ["anadolu-otomasyon-as", "adana-hassas-torna"],
    "requirement": "ISO 9001 belgeli 5 eksen CNC imalat",
    "lang": "tr"
  }
}
```
2. **Kullanıcı Onayıyla Teklif İsteme (`userApproved: true` zorunludur):**
```json
{
  "name": "firma_request_batch_quote",
  "arguments": {
    "slugs": ["anadolu-otomasyon-as", "adana-hassas-torna"],
    "requesterName": "Ali Kaya",
    "requesterEmail": "ali@sirket.com.tr",
    "message": "Karşılaştırma sonucunda CNC fason parça üretimi için teklif talep ediyoruz.",
    "userApproved": true
  }
}
```

> **Yetkili Kayıt (`Authorization: Bearer` / `FIRMANEX_AUTH_TOKEN`):** Uzak MCP'de `Authorization: Bearer <firebase-id-token>` başlığı veya yerel stdio sunucuda `FIRMANEX_AUTH_TOKEN` ortam değişkeni gönderildiğinde `firma_register` kaydı doğrulanmış sahip hesabına bağlar.

### D. Ürün + Şehir Bazlı Programatik Dizinler:
Her ürün ve şehir için anti-thin-content (boş sayfa engellemeli) zengin sayfalar:
`https://www.firmanex.com.tr/tedarikciler/mersin/kirmizi-mercimek`
Keşif metaverisi: `https://www.firmanex.com.tr/.well-known/mcp.json` · Canlı MCP: `https://www.firmanex.com.tr/api/mcp`

