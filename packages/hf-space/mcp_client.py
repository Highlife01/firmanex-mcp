"""HTTP client and strongly typed tool wrappers for the FirmaNex MCP Space."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any

DEFAULT_API_URL = os.environ.get("FIRMANEX_API_URL", "https://www.firmanex.com.tr").rstrip("/")
REQUEST_TIMEOUT_SECONDS = 20.0
USER_AGENT = "firmanex-hf-space/0.3.4"


def call_firmanex_mcp(
    tool_name: str,
    arguments: dict[str, Any] | None = None,
    *,
    api_url: str = DEFAULT_API_URL,
    opener: Any = None,
) -> str:
    """Invoke a read-only FirmaNex MCP tool over JSON-RPC and return pretty JSON."""
    clean_args = {
        key: value
        for key, value in (arguments or {}).items()
        if value is not None and value != ""
    }
    payload = json.dumps(
        {
            "jsonrpc": "2.0",
            "id": f"hf-space-{tool_name}",
            "method": "tools/call",
            "params": {"name": tool_name, "arguments": clean_args},
        },
        ensure_ascii=False,
    ).encode("utf-8")

    endpoint = f"{api_url.rstrip('/')}/api/mcp"
    request = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
    )

    open_fn = opener or urllib.request.urlopen
    try:
        with open_fn(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            status = getattr(response, "status", 200)
            raw_body = response.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as err:
        raise RuntimeError(f"FirmaNex MCP API returned HTTP {err.code}.") from err
    except urllib.error.URLError as err:
        raise RuntimeError(f"Unable to reach FirmaNex MCP API: {err.reason}") from err

    if status < 200 or status >= 300:
        raise RuntimeError(f"Unexpected FirmaNex MCP status: HTTP {status}.")

    try:
        rpc = json.loads(raw_body)
    except json.JSONDecodeError as err:
        raise RuntimeError("FirmaNex MCP API returned invalid JSON.") from err

    if isinstance(rpc, dict) and rpc.get("error"):
        err_obj = rpc["error"]
        message = err_obj.get("message") if isinstance(err_obj, dict) else str(err_obj)
        raise RuntimeError(f"FirmaNex MCP error: {message or 'Unknown error'}")

    result_obj = (rpc or {}).get("result") or {}
    content = result_obj.get("content", [])
    if isinstance(result_obj, dict) and result_obj.get("isError"):
        first_text = (
            content[0].get("text", "")
            if isinstance(content, list) and content and isinstance(content[0], dict)
            else ""
        )
        raise RuntimeError(f"FirmaNex MCP tool error: {first_text or 'Tool execution failed'}")

    if isinstance(content, list) and content and isinstance(content[0], dict):
        text = content[0].get("text", "")
        if isinstance(text, str) and text.strip():
            try:
                return json.dumps(json.loads(text), indent=2, ensure_ascii=False)
            except json.JSONDecodeError:
                return text

    return json.dumps(rpc.get("result", rpc), indent=2, ensure_ascii=False)


SUPPORTED_SEARCH_LANGUAGES = ("tr", "en", "ar", "de", "fr", "ru", "es", "it", "pl", "zh")


def search_turkish_suppliers(
    query: str = "",
    city: str = "",
    sector: str = "",
    product: str = "",
    business_type: str = "",
    lang: str = "tr",
    verified_only: bool = False,
    limit: int = 10,
) -> str:
    """Search Turkish B2B suppliers and manufacturers with verification details.

    Args:
        query: Natural language query, product keyword, or company name.
        city: Turkish province name or slug (e.g., mersin, bursa, kocaeli, istanbul).
        sector: Main sector slug or name (e.g., makine-ve-ekipman).
        product: Specific product name (e.g., kirmizi mercimek, CNC torna).
        business_type: Commercial role filter (URETICI, IHRACATCI, ITHALATCI, HIZMET_SAGLAYICI).
        lang: Search language code (tr, en, ar, de, fr, ru, es, it, pl, zh).
        verified_only: Restrict results to domain or corporate email verified companies.
        limit: Maximum number of results to return (1-50).
    """
    return call_firmanex_mcp(
        "firma_search",
        {
            "mode": "ai",
            "query": query.strip() or None,
            "city": city.strip() or None,
            "sector": sector.strip() or None,
            "product": product.strip() or None,
            "businessType": business_type.strip() or None,
            "lang": lang if lang in SUPPORTED_SEARCH_LANGUAGES else "tr",
            "verifiedOnly": bool(verified_only),
            "limit": max(1, min(int(limit), 50)),
        },
    )


def match_suppliers_ai(
    requirement: str,
    city: str = "",
    lang: str = "tr",
    limit: int = 8,
) -> str:
    """Match a procurement requirement to Turkish suppliers purely by organic AI relevance.

    Args:
        requirement: Natural language description of needed products or manufacturing capability.
        city: Optional preferred Turkish city.
        lang: Match language code (tr, en, ar, de, fr, ru, es, it, pl, zh).
        limit: Maximum number of matched suppliers (1-30).
    """
    if len(requirement.strip()) < 4:
        raise ValueError("Please provide a procurement requirement of at least 4 characters.")
    return call_firmanex_mcp(
        "firma_match",
        {
            "requirement": requirement.strip(),
            "city": city.strip() or None,
            "lang": lang if lang in SUPPORTED_SEARCH_LANGUAGES else "tr",
            "limit": max(1, min(int(limit), 30)),
        },
    )


def compare_suppliers(slugs_csv: str, requirement: str = "") -> str:
    """Compare 2 to 5 FirmaNex supplier profiles side by side.

    Args:
        slugs_csv: Comma-separated company slugs (2 to 5 slugs, e.g., limagrain-turkiye,gap-ihracat-gida).
        requirement: Optional buyer requirement to score keyword alignment.
    """
    slugs = [part.strip() for part in slugs_csv.split(",") if part.strip()]
    if len(slugs) < 2 or len(slugs) > 5:
        raise ValueError("Please supply between 2 and 5 comma-separated company slugs.")
    return call_firmanex_mcp(
        "firma_compare",
        {
            "slugs": slugs,
            "requirement": requirement.strip() or None,
        },
    )


def search_osb_companies(
    osb: str = "",
    city: str = "",
    sector: str = "",
    query: str = "",
    verified_only: bool = False,
    limit: int = 10,
) -> str:
    """Search manufacturers located in Turkish Organized Industrial Zones (OSB).

    Args:
        osb: OSB slug or code (e.g., gebze-osb, gosb, ikitelli-osb, ostim-osb, bursa-osb).
        city: Turkish province name or slug.
        sector: Sector slug.
        query: Additional product, service, or company keyword.
        verified_only: Restrict results to verified companies.
        limit: Maximum results (1-50).
    """
    return call_firmanex_mcp(
        "firma_search",
        {
            "mode": "osb",
            "osb": osb.strip() or None,
            "city": city.strip() or None,
            "sector": sector.strip() or None,
            "q": query.strip() or None,
            "verifiedOnly": bool(verified_only),
            "limit": max(1, min(int(limit), 50)),
        },
    )


def get_company_profile(slug: str, lang: str = "tr") -> str:
    """Fetch full public B2B corporate profile for a FirmaNex company slug.

    Args:
        slug: Company URL slug (e.g., limagrain-turkiye).
        lang: Preferred translation language (tr, en, ar, de, fr, ru, es, it, pl, zh).
    """
    clean = slug.strip()
    if not clean:
        raise ValueError("Company slug is required.")
    return call_firmanex_mcp(
        "firma_get_profile",
        {"slug": clean, "lang": lang if lang in SUPPORTED_SEARCH_LANGUAGES else "tr"},
    )


def inspect_company_verification(slug: str) -> str:
    """Inspect verification tier, DNS TXT / well-known proof channels, and trust badges.

    Args:
        slug: Company URL slug (e.g., limagrain-turkiye).
    """
    clean = slug.strip()
    if not clean:
        raise ValueError("Company slug is required.")
    return call_firmanex_mcp(
        "firma_get_profile",
        {"slug": clean, "includeVerification": True},
    )


def get_market_statistics(
    sector: str = "",
    city: str = "",
    include_osb: bool = True,
) -> str:
    """Retrieve live directory overview counts, province/sector density, and OSB metrics.

    Args:
        sector: Optional sector slug or name filter.
        city: Optional province slug or name filter.
        include_osb: Include active Organized Industrial Zone breakdown.
    """
    return call_firmanex_mcp(
        "firma_get_statistics",
        {
            "sector": sector.strip() or None,
            "city": city.strip() or None,
            "includeOsb": bool(include_osb),
        },
    )


def search_categories(query: str, limit: int = 15) -> str:
    """Search across 41 main NACE-aligned sectors and 603 subcategories.

    Args:
        query: Category, product, or NACE keyword (Turkish, English, or Arabic).
        limit: Maximum categories to return (1-50).
    """
    clean = query.strip()
    if not clean:
        raise ValueError("Category search query is required.")
    return call_firmanex_mcp(
        "firma_list_categories",
        {
            "q": clean,
            "limit": max(1, min(int(limit), 50)),
        },
    )


def search_companies_directory(
    q: str = "",
    city: str = "",
    district: str = "",
    sector: str = "",
    product: str = "",
    certificate: str = "",
    business_type: str = "",
    lang: str = "tr",
    verified_only: bool = False,
    limit: int = 10,
) -> str:
    """Search published companies in FirmaNex directory (`firma_search`).

    Args:
        q: Search keyword.
        city: Province name or slug.
        district: District name.
        sector: Sector slug or name.
        product: Product or service filter.
        certificate: Quality certificate filter (e.g. ISO 9001, CE).
        business_type: Commercial role filter.
        lang: Output language (tr, en, ar).
        verified_only: Verified companies only.
        limit: Maximum number of results (1-50).
    """
    return call_firmanex_mcp(
        "firma_search",
        {
            "q": q.strip() or None,
            "city": city.strip() or None,
            "district": district.strip() or None,
            "sector": sector.strip() or None,
            "product": product.strip() or None,
            "certificate": certificate.strip() or None,
            "businessType": business_type.strip() or None,
            "lang": lang if lang in SUPPORTED_SEARCH_LANGUAGES else "tr",
            "verifiedOnly": bool(verified_only),
            "limit": max(1, min(int(limit), 50)),
        },
    )


def check_company_duplicate(
    website: str = "",
    domain: str = "",
    name: str = "",
    city: str = "",
    phone: str = "",
    email: str = "",
) -> str:
    """Check whether a company already exists in FirmaNex (`firma_check_duplicate`).

    Args:
        website: Company website URL (e.g., https://www.structiva.com.tr).
        domain: Domain name (e.g., structiva.com.tr).
        name: Company legal or brand name.
        city: Turkish province name or slug.
        phone: Phone number.
        email: Corporate email address.
    """
    args = {
        "website": website.strip() or None,
        "domain": domain.strip() or None,
        "name": name.strip() or None,
        "city": city.strip() or None,
        "phone": phone.strip() or None,
        "email": email.strip() or None,
    }
    if not any(args.values()):
        raise ValueError("Provide at least one of website, domain, name, phone, or email.")
    return call_firmanex_mcp("firma_check_duplicate", args)


def extract_company_from_url(website: str) -> str:
    """Safely extract SSRF-protected SEO/GEO company metadata from a URL (`firma_extract_from_url`).

    Args:
        website: Public company website URL (e.g., https://www.structiva.com.tr).
    """
    clean = website.strip()
    if not clean:
        raise ValueError("Website URL is required.")
    return call_firmanex_mcp("firma_extract_from_url", {"website": clean})


def list_company_categories(
    lang: str = "tr",
    depth: int = 1,
    include_counts: bool = False,
    limit: int = 50,
) -> str:
    """List FirmaNex NACE sectors and subcategories (`firma_list_categories`).

    Args:
        lang: Language code (tr, en, ar).
        depth: Category tree depth (1 for main sectors, 2 for subcategories).
        include_counts: Include live published company counts per category.
        limit: Maximum number of categories to return (1-200).
    """
    return call_firmanex_mcp(
        "firma_list_categories",
        {
            "lang": lang if lang in SUPPORTED_SEARCH_LANGUAGES else "tr",
            "depth": max(1, min(int(depth), 4)),
            "includeCounts": bool(include_counts),
            "limit": max(1, min(int(limit), 200)),
        },
    )
