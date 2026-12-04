import os
from urllib.parse import quote

from ._http import APIError, request_json, require_env

SERVICE = "Gemini"

SYSTEM_INSTRUCTIONS = {
    "tr": "Yanıtını Türkçe ver.",
    "en": "Respond in English.",
}


def _configured_models() -> list[str]:
    raw_primary = require_env(SERVICE, "GEMINI_MODEL")
    raw_fallback = os.getenv("GEMINI_FALLBACK_MODEL", "").strip()
    candidates = [
        item.strip().removeprefix("models/")
        for source in (raw_primary, raw_fallback)
        for item in source.split(",")
        if item.strip()
    ]
    unique = list(dict.fromkeys(candidates))
    if not unique:
        raise APIError(f"{SERVICE} için GEMINI_MODEL ortam değişkeni gerekli.")
    return unique


def _is_retryable(error: APIError) -> bool:
    message = str(error)
    return (
        "HTTP 503" in message
        or "HTTP 429" in message
        or "zaman aşımına" in message
    )


def _call_generate_content(payload: dict, *, timeout: int = 30) -> str:
    api_key = require_env(SERVICE, "GEMINI_API_KEY")
    models = _configured_models()
    last_error: APIError | None = None

    for index, model in enumerate(models):
        try:
            data = request_json(
                SERVICE,
                "generativelanguage.googleapis.com",
                f"/v1beta/models/{quote(model, safe='')}:generateContent",
                headers={"x-goog-api-key": api_key},
                payload=payload,
                timeout=timeout,
            )
            for candidate in data.get("candidates", []):
                parts = candidate.get("content", {}).get("parts", [])
                text = "".join(part.get("text", "") for part in parts if not part.get("thought"))
                if text.strip():
                    return text
            raise APIError("Gemini metin yanıtı döndürmedi.")
        except APIError as error:
            last_error = error
            if index + 1 < len(models) and _is_retryable(error):
                continue
            raise

    assert last_error is not None
    raise last_error


def generate_text(prompt: str, *, language: str = "tr") -> str:
    """Gemini'den verilen istem için metin üretmesini iste."""
    instruction = SYSTEM_INSTRUCTIONS.get(language, SYSTEM_INSTRUCTIONS["tr"])
    return _call_generate_content(
        {
            "systemInstruction": {"parts": [{"text": instruction}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        },
        timeout=30,
    )


def generate_chat(
    messages: list[dict[str, str]],
    *,
    system_instruction: str,
    response_mime_type: str | None = None,
) -> str:
    """Çok turlu Gemini sohbeti yürüt ve modelin yanıt metnini döndür."""
    contents = [
        {"role": msg["role"], "parts": [{"text": msg["text"]}]}
        for msg in messages
    ]
    payload: dict = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
    }
    if response_mime_type:
        payload["generationConfig"] = {"responseMimeType": response_mime_type}
    return _call_generate_content(payload, timeout=30)
