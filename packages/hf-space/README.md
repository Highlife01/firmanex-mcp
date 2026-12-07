---
title: FirmaNex Türkiye B2B MCP Server
emoji: 🏭
colorFrom: blue
colorTo: green
sdk: gradio
sdk_version: 5.38.0
app_file: app.py
pinned: false
license: mit
short_description: FirmaNex resmi Türkiye B2B üretici, OSB ve tedarikçi MCP sunucusu
tags:
  - mcp-server
  - firmanex
  - b2b
  - turkey
  - suppliers
  - osb
  - nace
  - turkish
datasets:
  - highlife01/firmanex-b2b-taxonomy
---

# FirmaNex — Resmi Türkiye B2B Üretici, OSB & Tedarikçi Keşif MCP Sunucusu

Bu Hugging Face Space, Türkiye'nin yapay zekâ uyumlu (AI-Native) B2B firma keşif ve teklif platformu **[FirmaNex (firmanex.com.tr)](https://www.firmanex.com.tr)** için **resmi Gradio MCP (`mcp_server=True`)** arayüzü ve keşif sunucusudur.

## Resmi FirmaNex Hugging Face Varlıkları

- **Resmi Hugging Face MCP Space:** [`highlife01/firmanexmcp`](https://huggingface.co/spaces/highlife01/firmanexmcp) · SSE: `https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse`
- **Resmi Hugging Face Açık B2B Veri Seti (CC-BY-4.0):** [`highlife01/firmanex-b2b-taxonomy`](https://huggingface.co/datasets/highlife01/firmanex-b2b-taxonomy) (40 ana sektör, 594+ NACE uyumlu alt uzmanlık, 20 ticari rol, 81 il ve OSB sanayi bölgeleri)
- **Canlı Uzak Streamable HTTP MCP Uç Noktası (`v0.3.4`):** `https://www.firmanex.com.tr/api/mcp`
- **Resmi MCP Registry:** `io.github.Highlife01/firmanex` · **npm:** [`firmanex-mcp`](https://www.npmjs.com/package/firmanex-mcp) & [`firmanex`](https://www.npmjs.com/package/firmanex)

## Sunulan 13 Salt-Okunur Keşif MCP Aracı (Tools)

- `search_turkish_suppliers`: Doğal dil sorgusu, il, sektör, ürün, ticari rol ve doğrulama durumuna göre B2B tedarikçi arama (`firma_search` `mode="ai"`)
- `search_companies_directory`: Firma, sertifika, dil ve kategori filtresiyle dizin araması (`firma_search` `mode="standard"`)
- `match_suppliers_ai`: Doğal dil tedarik ihtiyacına göre sponsor etkisinden bağımsız organik eşleştirme (`firma_match`)
- `compare_suppliers`: En fazla 5 firmayı yan yana doğrulama ve iletişim kanallarıyla karşılaştırma (`firma_compare`)
- `search_osb_companies`: GOSB, İkitelli OSB, İTOSB, OSTİM, Bursa OSB, Başpınar OSB gibi Organize Sanayi Bölgelerinde arama (`firma_search` `mode="osb"`)
- `get_company_profile`: Tek bir firmanın tam B2B profil detaylarını görüntüleme (`firma_get_profile`)
- `check_company_duplicate`: Kayıt öncesi alan adı, telefon veya unvan+şehir mükerrer kontrolü (`firma_check_duplicate`)
- `extract_company_from_url`: Web sitesinden SSRF korumalı salt-okunur SEO/GEO önizlemesi çıkarımı (`firma_extract_from_url`)
- `inspect_company_verification`: DNS TXT / `.well-known` sahiplik doğrulama hedefleri ve güven kanıtlarını inceleme (`firma_get_profile` `includeVerification=true`)
- `get_market_statistics`: Canlı Türkiye il, sektör, OSB, güncellik ve doğrulama istatistiklerini sorgulama (`firma_get_statistics`)
- `search_categories`: 40 ana sektör ve 594+ alt kategori içinde çok dilli arama (`firma_list_categories` `q`)
- `list_company_categories`: NACE uyumlu sektör ve alt kategorileri listeleme (`firma_list_categories`)
- `check_firmanex_runtime`: Hugging Face ZeroGPU çalışma zamanında FirmaNex canlı MCP/API bağlantısını doğrulayan sağlık kontrolü (`firma_get_statistics`)

## Doğrudan Uzak Streamable HTTP MCP Uç Noktası (17 Birleşik `firma_*` Aracı — `v0.3.4`)

Tekil/toplu firma kaydı (`firma_register`), OAuth 2.1 sahip listeleme (`firma_list_owned`), sahiplik doğrulama (`firma_verify_ownership`), profil güncelleme (`firma_update_profile`) ve kullanıcı onaylı teklif (`firma_request_quote`) dahil tam **17 birleşik `firma_*` MCP aracına**, 2 MCP promptuna ve 10 kaynağa (ChatGPT Apps SDK Skybridge widget'ları dahil) doğrudan bağlanmak için:

```bash
https://www.firmanex.com.tr/api/mcp
```

- Açık B2B Taksonomi Veri Seti: https://www.firmanex.com.tr/veri-seti (`https://www.firmanex.com.tr/api/datasets/b2b-taxonomy`)
- Makine keşfi (`llms.txt`): https://www.firmanex.com.tr/llms.txt
- Geliştirici dokümantasyonu: https://www.firmanex.com.tr/entegrasyon
- Kaynak kod: https://github.com/Highlife01/firmanex-mcp
