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
short_description: Türkiye B2B üretici, OSB ve tedarikçi keşif MCP sunucusu
tags:
  - mcp-server
  - b2b
  - turkey
  - suppliers
  - osb
---

# FirmaNex — Türkiye B2B Üretici, OSB & Tedarikçi Keşif MCP Sunucusu

Bu Hugging Face Space, Türkiye'nin yapay zekâ destekli B2B firma rehberi **[FirmaNex](https://www.firmanex.com.tr)** için resmi **Gradio MCP (`mcp_server=True`)** arayüzü ve keşif sunucusudur.

## Sunulan 13 MCP Aracı (Tools)

- `search_turkish_suppliers`: Doğal dil sorgusu, il, sektör, ürün, ticari rol ve doğrulama durumuna göre B2B tedarikçi arama (`firma_search_b2b_ai`)
- `search_companies_directory`: Firma, sertifika, dil ve kategori filtresiyle dizin araması (`firma_search`)
- `match_suppliers_ai`: Doğal dil tedarik ihtiyacına göre sponsor etkisinden bağımsız organik eşleştirme (`firma_match_ai`)
- `compare_suppliers`: En fazla 5 firmayı yan yana doğrulama ve iletişim kanallarıyla karşılaştırma (`firma_compare`)
- `search_osb_companies`: GOSB, İkitelli OSB, İTOSB, OSTİM, Bursa OSB, Başpınar OSB gibi Organize Sanayi Bölgelerinde arama (`osb_search`)
- `get_company_profile`: Tek bir firmanın tam B2B profil detaylarını görüntüleme (`firma_get_profile`)
- `check_company_duplicate`: Kayıt öncesi alan adı, telefon veya unvan+şehir mükerrer kontrolü (`firma_check_duplicate`)
- `extract_company_from_url`: Web sitesinden SSRF korumalı SEO/GEO taslak çıkarımı (`firma_extract_from_url`)
- `inspect_company_verification`: DNS TXT / `.well-known` sahiplik doğrulama hedefleri ve güven kanıtlarını inceleme (`firma_verify`)
- `get_market_statistics`: Canlı Türkiye il, sektör, OSB, güncellik ve doğrulama istatistiklerini sorgulama (`market_statistics`)
- `search_categories`: 40 ana sektör ve 594+ alt kategori içinde çok dilli arama (`category_search`)
- `list_company_categories`: NACE uyumlu sektör ve alt kategorileri listeleme (`firma_list_categories`)
- `check_firmanex_runtime`: Hugging Face ZeroGPU çalışma zamanında FirmaNex canlı MCP/API bağlantısını doğrulayan sağlık kontrolü (`market_statistics`)

## Doğrudan Uzak Streamable HTTP MCP Uç Noktası

Kayıt (`firma_register`, `firma_bulk_register`) ve kullanıcı onaylı teklif (`firma_request_quote`) araçları da dahil tam **26 MCP aracına** (`v0.3.2`) ve ChatGPT Apps SDK widget kaynaklarına doğrudan bağlanmak için:

```bash
https://www.firmanex.com.tr/api/mcp
```

- Makine keşfi (`llms.txt`): https://www.firmanex.com.tr/llms.txt
- Geliştirici dokümantasyonu: https://www.firmanex.com.tr/entegrasyon
- Kaynak kod: https://github.com/Highlife01/firmanex-mcp
