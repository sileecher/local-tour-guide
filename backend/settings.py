"""Search geography is independent of the visitor's interface language."""

import os
import re


def search_country() -> str | None:
    scope = os.getenv("SEARCH_SCOPE", "global").strip().lower()
    if scope == "global":
        return None
    country = os.getenv("DEFAULT_COUNTRY", "TR").strip().upper()
    if scope != "country" or not re.fullmatch("[A-Z]{2}", country):
        raise ValueError("Use SEARCH_SCOPE=global or country with a two-letter DEFAULT_COUNTRY.")
    return country


def visit_timezone(detected: str | None = None) -> str | None:
    zone = os.getenv("TIMEZONE", "auto").strip() or "auto"
    return detected if zone == "auto" else zone
