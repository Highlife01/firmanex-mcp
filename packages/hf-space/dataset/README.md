---
pretty_name: "FirmaNex Türkiye B2B Sektör, NACE Rev.2, 81 İl ve OSB Açık Veri Seti"
license: cc-by-4.0
language:
  - tr
  - en
  - ar
tags:
  - firmanex
  - b2b
  - turkey
  - nace
  - taxonomy
  - osb
  - industrial-zones
  - suppliers
  - mcp
task_categories:
  - text-classification
  - zero-shot-classification
  - feature-extraction
size_categories:
  - n<1K
configs:
  - config_name: categories
    data_files:
      - split: train
        path: categories.jsonl
  - config_name: business_types
    data_files:
      - split: train
        path: business_types.jsonl
  - config_name: provinces_and_osb
    data_files:
      - split: train
        path: provinces_and_osb.jsonl
---

# FirmaNex — Türkiye B2B Sektör, NACE Rev.2, 81 İl ve OSB Açık Veri Seti

Bu depo, Türkiye'nin yapay zekâ uyumlu (AI-Native) B2B üretici, ihracatçı ve tedarikçi keşif platformu **[FirmaNex (firmanex.com.tr)](https://www.firmanex.com.tr)** tarafından **CC-BY-4.0** açık lisansıyla yayımlanan **resmi B2B referans taksonomi ve sanayi bölgeleri veri setidir**.

## Resmi Kurumsal Kimlik & Hugging Face Varlığı (Entity Disambiguation)

- **Platform:** [FirmaNex — Türkiye Yapay Zekâ Destekli B2B Firma Rehberi](https://www.firmanex.com.tr)
- **Resmi Hugging Face Veri Seti (Bu Depo):** [`highlife01/firmanex-b2b-taxonomy`](https://huggingface.co/datasets/highlife01/firmanex-b2b-taxonomy)
- **Resmi Hugging Face Gradio MCP Space:** [`highlife01/firmanexmcp`](https://huggingface.co/spaces/highlife01/firmanexmcp) (`https://highlife01-firmanexmcp.hf.space/gradio_api/mcp/sse`)
- **Canlı Uzak Streamable HTTP MCP Sunucusu (`v0.3.4`, 17 `firma_*` aracı):** `https://www.firmanex.com.tr/api/mcp`
- **Resmi MCP Registry Kaydı:** `io.github.Highlife01/firmanex`
- **Birincil Canlı Veri Seti & Dokümantasyon:** [firmanex.com.tr/veri-seti](https://www.firmanex.com.tr/veri-seti) · `https://www.firmanex.com.tr/api/datasets/b2b-taxonomy`
- **Public MCP GitHub Deposu:** [Highlife01/firmanex-mcp](https://github.com/Highlife01/firmanex-mcp)

> **Not:** FirmaNex, temel dil modeli (LLM) eğiten bir model sağlayıcısı değil; yapay zekâ ajanlarının (ChatGPT, Claude, Gemini, Perplexity, Cursor, Codex) standart **Model Context Protocol (MCP)** ve açık veri uçları üzerinden Türkiye'deki doğrulanmış sanayi üreticilerini keşfetmesini sağlayan B2B veri ve teklif (RFQ) altyapısıdır. Resmi Hugging Face varlıkları doğrulanan geliştirici hesabı (`highlife01`) altında yayımlanmaktadır.

## Veri Seti İçeriği (JSONL)

| Yapılandırma (`config_name`) | Dosya | Kayıt Sayısı | Açıklama |
| --- | --- | --- | --- |
| `categories` | `categories.jsonl` | 634 (40 ana sektör + 594 alt uzmanlık) | Türkçe, İngilizce ve Arapça kategori adları, açıklamaları, danışma amaçlı NACE Rev.2 eşleşmeleri ve anahtar kelimeler. |
| `business_types` | `business_types.jsonl` | 20 | B2B ticari faaliyet rolleri (`URETICI`, `IHRACATCI`, `FASON_URETICI`, `YETKILI_DISTRIBUTOR` vb. — TR/EN/AR). |
| `provinces_and_osb` | `provinces_and_osb.jsonl` | 143 (81 il + 62 OSB) | Türkiye'nin 81 ili (plaka kodu ve slug) ile başlıca Organize Sanayi Bölgeleri (GOSB, İOSB, OSTİM, İTOSB, NOSAB, ASO vb.). |

## Python `datasets` ile Hızlı Kullanım

```python
from datasets import load_dataset

categories = load_dataset("highlife01/firmanex-b2b-taxonomy", "categories", split="train")
roles = load_dataset("highlife01/firmanex-b2b-taxonomy", "business_types", split="train")
geography = load_dataset("highlife01/firmanex-b2b-taxonomy", "provinces_and_osb", split="train")

print(categories[0])
```

## Lisans ve Atıf (Citation)

Bu açık referans taksonomi veri seti **Creative Commons Attribution 4.0 International (CC-BY-4.0)** lisansıyla sunulmaktadır ve hiçbir kişisel veri (PII) içermez. Atıf için kaynak olarak `https://www.firmanex.com.tr/veri-seti` bağlantısını gösterebilirsiniz.
