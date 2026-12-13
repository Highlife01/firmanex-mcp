"""Gradio MCP Server Space for FirmaNex (https://www.firmanex.com.tr)."""

from __future__ import annotations

import gradio as gr

from mcp_client import (
    check_company_duplicate,
    compare_suppliers,
    extract_company_from_url,
    get_company_profile,
    get_market_statistics,
    inspect_company_verification,
    list_company_categories,
    match_suppliers_ai,
    search_categories,
    search_companies_directory,
    search_osb_companies,
    search_turkish_suppliers,
)


def check_firmanex_runtime(note: str = "ping") -> str:
    """Verify live FirmaNex B2B MCP runtime connectivity.

    Args:
        note: Optional diagnostic ping label.
    """
    _ = note
    return get_market_statistics(include_osb=False)


def build_demo() -> gr.TabbedInterface:
    """Build the multi-tool Gradio UI & MCP Server interface (13 aligned tools)."""
    return gr.TabbedInterface(
        interface_list=[
            gr.Interface(
                fn=search_turkish_suppliers,
                inputs=[
                    gr.Textbox(value="", label="Search Query", placeholder="e.g. Mersin kırmızı mercimek ihracatçısı"),
                    gr.Textbox(value="", label="City", placeholder="mersin, bursa, kocaeli, istanbul"),
                    gr.Textbox(value="", label="Sector Slug", placeholder="gida-tarim-ve-hayvancilik"),
                    gr.Textbox(value="", label="Product", placeholder="kırmızı mercimek"),
                    gr.Dropdown(
                        choices=["", "URETICI", "IHRACATCI", "ITHALATCI", "HIZMET_SAGLAYICI"],
                        value="",
                        label="Business Type",
                    ),
                    gr.Dropdown(
                        choices=["tr", "en", "ar", "de", "fr", "ru", "es", "it", "pl", "zh"],
                        value="tr",
                        label="Language",
                    ),
                    gr.Checkbox(value=False, label="Verified Only"),
                    gr.Slider(minimum=1, maximum=50, value=10, step=1, label="Limit"),
                ],
                outputs=gr.Code(language="json", label="B2B Suppliers"),
                description="Search published Turkish B2B manufacturers, exporters, and service providers (firma_search mode=ai).",
            ),
            gr.Interface(
                fn=search_companies_directory,
                inputs=[
                    gr.Textbox(value="", label="Query", placeholder="lazer kesim, CNC, çelik hangar"),
                    gr.Textbox(value="", label="City", placeholder="adana, istanbul"),
                    gr.Textbox(value="", label="District", placeholder="seyhan"),
                    gr.Textbox(value="", label="Sector", placeholder="makine-ve-ekipman"),
                    gr.Textbox(value="", label="Product", placeholder="celik yapi"),
                    gr.Textbox(value="", label="Certificate", placeholder="ISO 9001"),
                    gr.Dropdown(
                        choices=["", "URETICI", "IMALATCI", "IHRACATCI", "ITHALATCI", "HIZMET_SAGLAYICI"],
                        value="",
                        label="Business Type",
                    ),
                    gr.Dropdown(
                        choices=["tr", "en", "ar", "de", "fr", "ru", "es", "it", "pl", "zh"],
                        value="tr",
                        label="Language",
                    ),
                    gr.Checkbox(value=False, label="Verified Only"),
                    gr.Slider(minimum=1, maximum=50, value=10, step=1, label="Limit"),
                ],
                outputs=gr.Code(language="json", label="Directory Search Results"),
                description="Search the FirmaNex company index with filters and certificates (firma_search).",
            ),
            gr.Interface(
                fn=match_suppliers_ai,
                inputs=[
                    gr.Textbox(
                        value="",
                        label="Procurement Requirement",
                        placeholder="e.g. Bursa'da ISO 9001 belgeli CNC fason imalat üreticisi arıyorum",
                    ),
                    gr.Textbox(value="", label="Preferred City", placeholder="bursa"),
                    gr.Dropdown(
                        choices=["tr", "en", "ar", "de", "fr", "ru", "es", "it", "pl", "zh"],
                        value="tr",
                        label="Language",
                    ),
                    gr.Slider(minimum=1, maximum=30, value=8, step=1, label="Limit"),
                ],
                outputs=gr.Code(language="json", label="Organic AI Matches"),
                description="Rank suppliers strictly by organic relevance without paid showcase weighting (firma_match).",
            ),
            gr.Interface(
                fn=search_osb_companies,
                inputs=[
                    gr.Textbox(value="", label="OSB Slug / Code", placeholder="gebze-osb, gosb, ikitelli-osb, ostim-osb"),
                    gr.Textbox(value="", label="City", placeholder="kocaeli"),
                    gr.Textbox(value="", label="Sector Slug", placeholder="makine-ve-ekipman"),
                    gr.Textbox(value="", label="Keyword", placeholder="cnc"),
                    gr.Checkbox(value=False, label="Verified Only"),
                    gr.Slider(minimum=1, maximum=50, value=10, step=1, label="Limit"),
                ],
                outputs=gr.Code(language="json", label="OSB Companies"),
                description="Discover factories inside Turkish Organized Industrial Zones (firma_search mode=osb).",
            ),
            gr.Interface(
                fn=compare_suppliers,
                inputs=[
                    gr.Textbox(
                        value="",
                        label="Company Slugs (comma-separated, 2-5)",
                        placeholder="limagrain-turkiye,gap-ihracat-gida",
                    ),
                    gr.Textbox(value="", label="Optional Buyer Requirement", placeholder="tohum ihracat"),
                ],
                outputs=gr.Code(language="json", label="Comparison Matrix"),
                description="Compare verification level, profile completeness, and contact readiness (firma_compare).",
            ),
            gr.Interface(
                fn=get_company_profile,
                inputs=[
                    gr.Textbox(value="", label="Company Slug", placeholder="structiva"),
                    gr.Dropdown(
                        choices=["tr", "en", "ar", "de", "fr", "ru", "es", "it", "pl", "zh"],
                        value="tr",
                        label="Language",
                    ),
                ],
                outputs=gr.Code(language="json", label="Company Profile"),
                description="Retrieve full public B2B corporate metadata for a FirmaNex profile (firma_get_profile).",
            ),
            gr.Interface(
                fn=check_company_duplicate,
                inputs=[
                    gr.Textbox(value="", label="Website URL", placeholder="https://www.structiva.com.tr"),
                    gr.Textbox(value="", label="Domain", placeholder="structiva.com.tr"),
                    gr.Textbox(value="", label="Company Name", placeholder="STRUCTIVA"),
                    gr.Textbox(value="", label="City", placeholder="adana"),
                    gr.Textbox(value="", label="Phone", placeholder="+90 532 055 09 45"),
                    gr.Textbox(value="", label="Email", placeholder="info@structiva.com.tr"),
                ],
                outputs=gr.Code(language="json", label="Duplicate Check"),
                description="Check for existing company listings before registration (firma_check_duplicate).",
            ),
            gr.Interface(
                fn=extract_company_from_url,
                inputs=[gr.Textbox(value="", label="Website URL", placeholder="https://www.structiva.com.tr")],
                outputs=gr.Code(language="json", label="Extracted Profile Draft"),
                description="Analyze a public website with SSRF and prompt-injection guards without saving to DB (firma_extract_from_url).",
            ),
            gr.Interface(
                fn=inspect_company_verification,
                inputs=[gr.Textbox(value="", label="Company Slug", placeholder="structiva")],
                outputs=gr.Code(language="json", label="Verification Evidence"),
                description="Audit domain verification status, DNS TXT host, and trust provenance (firma_get_profile includeVerification=true).",
            ),
            gr.Interface(
                fn=get_market_statistics,
                inputs=[
                    gr.Textbox(value="", label="Optional Sector Filter", placeholder="makine-ve-ekipman"),
                    gr.Textbox(value="", label="Optional City Filter", placeholder="istanbul"),
                    gr.Checkbox(value=True, label="Include OSB Zones"),
                ],
                outputs=gr.Code(language="json", label="Live Directory Statistics"),
                description="Inspect real-time counts across 81 Turkish provinces, 41 sectors, and OSBs (firma_get_statistics).",
            ),
            gr.Interface(
                fn=search_categories,
                inputs=[
                    gr.Textbox(value="", label="Category Keyword", placeholder="cnc, tarım, ambalaj"),
                    gr.Slider(minimum=1, maximum=50, value=15, step=1, label="Limit"),
                ],
                outputs=gr.Code(language="json", label="Categories"),
                description="Search 41 NACE-aligned sectors and 603 B2B subcategories (firma_list_categories q).",
            ),
            gr.Interface(
                fn=list_company_categories,
                inputs=[
                    gr.Dropdown(choices=["tr", "en", "ar"], value="tr", label="Language"),
                    gr.Slider(minimum=1, maximum=4, value=1, step=1, label="Depth"),
                    gr.Checkbox(value=False, label="Include Company Counts"),
                    gr.Slider(minimum=1, maximum=200, value=50, step=1, label="Limit"),
                ],
                outputs=gr.Code(language="json", label="Category Catalog"),
                description="List FirmaNex NACE sectors and subcategories with counts (firma_list_categories).",
            ),
            gr.Interface(
                fn=check_firmanex_runtime,
                inputs=[gr.Textbox(value="ping", label="Diagnostic Label")],
                outputs=gr.Code(language="json", label="Runtime Status"),
                description="CPU-safe HTTP healthcheck verifying live FirmaNex MCP backend connectivity.",
            ),
        ],
        tab_names=[
            "AI Search",
            "Directory Search",
            "AI Match",
            "OSB Search",
            "Compare",
            "Profile",
            "Duplicate Check",
            "Extract URL",
            "Verify Audit",
            "Market Stats",
            "Category Search",
            "Category Catalog",
            "Healthcheck",
        ],
        title="FirmaNex — Türkiye B2B & OSB MCP Server",
    )


demo = build_demo()

if __name__ == "__main__":
    demo.launch(server_name="0.0.0.0", server_port=7860, mcp_server=True)
