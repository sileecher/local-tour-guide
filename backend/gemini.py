from urllib.parse import quote

from ._http import APIError, request_json, require_env

SERVICE = "Gemini"


def generate_text(prompt: str) -> str:
    """Gemini'den verilen istem için Türkçe metin üretmesini iste."""
    api_key = require_env(SERVICE, "GEMINI_API_KEY")
    model = require_env(SERVICE, "GEMINI_MODEL").removeprefix("models/")
    data = request_json(
        SERVICE,
        "generativelanguage.googleapis.com",
        f"/v1beta/models/{quote(model, safe='')}:generateContent",
        headers={"x-goog-api-key": api_key},
        payload={
            "systemInstruction": {"parts": [{"text": "Yanıtını Türkçe ver."}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        },
        timeout=30,
    )
    for candidate in data.get("candidates", []):
        parts = candidate.get("content", {}).get("parts", [])
        text = "".join(part.get("text", "") for part in parts if not part.get("thought"))
        if text.strip():
            return text
    raise APIError("Gemini metin yanıtı döndürmedi.")
