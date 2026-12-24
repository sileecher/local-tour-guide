import re
from math import asin, cos, degrees, radians, sin, sqrt
from urllib.parse import quote, urlsplit

import httpx

from ._http import APIError, request_bytes, request_json, require_env
from .settings import search_country, visit_timezone

SERVICE = "Google Places"
HOST = "places.googleapis.com"
SEARCH_FIELDS = (
    "places.id,places.displayName.text,places.formattedAddress,"
    "places.location,places.addressComponents"
)
NEARBY_FIELDS = (
    ",places.types,places.primaryTypeDisplayName.text,places.rating,places.timeZone,"
    "places.regularOpeningHours.periods,places.businessStatus"
)
DETAIL_FIELDS = (
    "rating,userRatingCount,regularOpeningHours,reviews,"
    "priceLevel,websiteUri,nationalPhoneNumber,photos"
)
MAX_PHOTOS = 3
PHOTO_MIN_WIDTH = 100
PHOTO_MAX_WIDTH = 1200
MAX_PHOTO_BYTES = 5_000_000
PHOTO_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
PHOTO_HOST = "googleusercontent.com"
# Google'ın fotoğraf adı biçimi. Fotoğraf proxy'si de aynı kuralı kullanır.
PHOTO_NAME_PATTERN = r"places/[A-Za-z0-9_-]+/photos/[A-Za-z0-9_-]+"
PRICE_LEVELS = {
    "PRICE_LEVEL_FREE": 0,
    "PRICE_LEVEL_INEXPENSIVE": 1,
    "PRICE_LEVEL_MODERATE": 2,
    "PRICE_LEVEL_EXPENSIVE": 3,
    "PRICE_LEVEL_VERY_EXPENSIVE": 4,
}
EARTH_RADIUS_METERS = 6_371_000
SEARCH_RADIUS_METERS = 6_000


def _search_rectangle(
    latitude: float, longitude: float, radius_meters: float = SEARCH_RADIUS_METERS
) -> dict:
    angular_radius = radius_meters / EARTH_RADIUS_METERS
    latitude_delta = degrees(angular_radius)
    if abs(latitude) + latitude_delta >= 90:
        west, east = -180, 180
    else:
        longitude_delta = degrees(asin(sin(angular_radius) / cos(radians(latitude))))
        west = (longitude - longitude_delta + 180) % 360 - 180
        east = (longitude + longitude_delta + 180) % 360 - 180
    return {
        "low": {"latitude": max(-90, latitude - latitude_delta), "longitude": west},
        "high": {"latitude": min(90, latitude + latitude_delta), "longitude": east},
    }


def _distance_meters(origin: dict[str, float], destination: dict[str, float]) -> float:
    start_lat, end_lat = radians(origin["latitude"]), radians(destination["latitude"])
    longitude_delta = radians(destination["longitude"] - origin["longitude"])
    haversine = sin((end_lat - start_lat) / 2) ** 2
    haversine += cos(start_lat) * cos(end_lat) * sin(longitude_delta / 2) ** 2
    return 2 * EARTH_RADIUS_METERS * asin(sqrt(min(1, haversine)))


def _locale(language: str = "tr") -> dict[str, str]:
    country = search_country()
    return {"languageCode": language, **({"regionCode": country} if country else {})}


def _text_query(query: str) -> str:
    country = search_country()
    if not country:
        return query
    return f"{query}, {'Türkiye' if country == 'TR' else country}"


def _matches_country(place: dict, country: str | None) -> bool:
    # regionCode influences formatting and ranking. Enforce the optional filter here.
    return country is None or any(
        part.get("shortText") == country and "country" in part.get("types", [])
        for part in place.get("addressComponents", [])
    )


def search_places(
    query: str,
    *,
    origin: dict[str, float] | None = None,
    language: str = "tr",
    radius_meters: int = SEARCH_RADIUS_METERS,
) -> list[dict]:
    """Konum verilirse en yakın eşleşmelerden başlayarak döndür."""
    fields = SEARCH_FIELDS
    payload = {"textQuery": _text_query(query), **_locale(language)}
    if origin is not None:
        fields += NEARBY_FIELDS
        payload.update(
            textQuery=query,
            locationRestriction={"rectangle": _search_rectangle(**origin, radius_meters=radius_meters)},
            rankPreference="DISTANCE",
        )

    data = request_json(
        SERVICE,
        HOST,
        "/v1/places:searchText",
        headers={
            "X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY"),
            "X-Goog-FieldMask": fields,
        },
        payload=payload,
    )
    return _results(data, origin, radius_meters)


def search_nearby(
    origin: dict[str, float],
    included_types: list[str],
    *,
    language: str = "tr",
    radius_meters: int = SEARCH_RADIUS_METERS,
    primary_only: bool = False,
) -> list[dict]:
    """Verilen türlerdeki yakın mekânları en yakından başlayarak döndür."""
    data = request_json(
        SERVICE,
        HOST,
        "/v1/places:searchNearby",
        headers={
            "X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY"),
            "X-Goog-FieldMask": SEARCH_FIELDS + NEARBY_FIELDS,
        },
        payload={
            ("includedPrimaryTypes" if primary_only else "includedTypes"): included_types,
            "maxResultCount": 20,
            "rankPreference": "DISTANCE",
            "locationRestriction": {
                "circle": {"center": origin, "radius": radius_meters},
            },
            **_locale(language),
        },
    )
    return _results(data, origin, radius_meters)


def _results(
    data: dict, origin: dict[str, float] | None, radius_meters: int = SEARCH_RADIUS_METERS
) -> list[dict]:
    results = []
    country = search_country()
    for place in data.get("places", []):
        coordinates = place.get("location")
        if not coordinates or not _matches_country(place, country):
            continue
        result = {
            "place_id": place["id"],
            "name": place["displayName"]["text"],
            "address": place.get("formattedAddress"),
            "location": coordinates,
        }
        if origin is not None:
            distance = _distance_meters(origin, coordinates)
            if distance > radius_meters:
                continue
            result.update(
                distance_meters=round(distance),
                type=place.get("primaryTypeDisplayName", {}).get("text"),
                types=place.get("types", []),
                rating=place.get("rating"),
                opening_hours=place.get("regularOpeningHours"),
                business_status=place.get("businessStatus"),
                timezone=visit_timezone((place.get("timeZone") or {}).get("id")),
            )
        results.append(result)

    if origin is not None:
        results.sort(key=lambda place: place["distance_meters"])
    return results


def _url_with_scheme(value, schemes: tuple[str, ...]) -> str | None:
    """Yalnızca izin verilen şemalarla başlayan bağlantıları döndür."""
    if isinstance(value, str) and value.lower().startswith(schemes):
        return value
    return None


def _photo_attribution(photo: dict) -> dict | None:
    """Fotoğrafın ilk yazarını (ad ve https bağlantı) döndür."""
    authors = photo.get("authorAttributions")
    author = authors[0] if isinstance(authors, list) and authors else None
    if not isinstance(author, dict) or not isinstance(author.get("displayName"), str):
        return None
    return {
        "name": author["displayName"],
        "uri": _url_with_scheme(author.get("uri"), ("https://",)),
    }


def _photos(data: dict) -> list[dict]:
    """En fazla MAX_PHOTOS geçerli fotoğrafı döndür."""
    photos = []
    for photo in data.get("photos") or []:
        if not isinstance(photo, dict):
            continue
        name = photo.get("name")
        if not isinstance(name, str) or not re.fullmatch(PHOTO_NAME_PATTERN, name):
            continue
        photos.append({
            "name": name,
            "width": photo.get("widthPx"),
            "height": photo.get("heightPx"),
            "attribution": _photo_attribution(photo),
        })
        if len(photos) == MAX_PHOTOS:
            break
    return photos


def get_place_details(
    place_id: str, *, language: str = "tr", include_place: bool = False,
    origin: dict[str, float] | None = None,
) -> dict:
    """Seçilen mekânın puanını, saatlerini, yorumlarını, fiyatını, iletişim bilgilerini ve fotoğraflarını döndür."""
    fields = DETAIL_FIELDS
    if include_place:
        fields += ",id,displayName.text,formattedAddress,location,types,primaryTypeDisplayName.text,businessStatus,timeZone"
    data = request_json(
        SERVICE,
        HOST,
        f"/v1/places/{quote(place_id, safe='')}",
        params=_locale(language),
        headers={
            "X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY"),
            "X-Goog-FieldMask": fields,
        },
    )
    details = {
        "rating": data.get("rating"),
        "user_rating_count": data.get("userRatingCount"),
        "opening_hours": data.get("regularOpeningHours"),
        "reviews": data.get("reviews", []),
        "price_level": PRICE_LEVELS.get(data.get("priceLevel")),
        "website": _url_with_scheme(data.get("websiteUri"), ("http://", "https://")),
        "phone": data.get("nationalPhoneNumber") if isinstance(data.get("nationalPhoneNumber"), str) else None,
        "photos": _photos(data),
    }
    if include_place:
        if not data.get("id") or not data.get("location") or not data.get("displayName", {}).get("text"):
            raise APIError("Google Places mekân bilgisi eksik.")
        details["place"] = _place_summary(data, origin)
    return details


def _place_summary(place: dict, origin: dict[str, float] | None) -> dict:
    coordinates = place["location"]
    return {
        "place_id": place["id"],
        "name": place["displayName"]["text"],
        "address": place.get("formattedAddress"),
        "location": coordinates,
        "distance_meters": round(_distance_meters(origin, coordinates)) if origin is not None else None,
        "type": place.get("primaryTypeDisplayName", {}).get("text"),
        "types": place.get("types", []),
        "rating": place.get("rating"),
        "opening_hours": place.get("regularOpeningHours"),
        "business_status": place.get("businessStatus"),
        "timezone": visit_timezone((place.get("timeZone") or {}).get("id")),
    }


def resolve_place(
    query: str, *, origin: dict[str, float] | None = None, language: str = "tr"
) -> dict | None:
    """Sohbetten seçilen mekânı, varsa başlangıç konumuna öncelik vererek bul."""
    payload: dict = {
        "textQuery": _text_query(query),
        "maxResultCount": 5,
        **_locale(language),
    }
    if origin is not None:
        payload["locationBias"] = {
            "circle": {"center": origin, "radius": SEARCH_RADIUS_METERS},
        }
    data = request_json(
        SERVICE,
        HOST,
        "/v1/places:searchText",
        headers={
            "X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY"),
            "X-Goog-FieldMask": SEARCH_FIELDS + NEARBY_FIELDS,
        },
        payload=payload,
    )
    country = search_country()
    for place in data.get("places", []):
        coordinates = place.get("location")
        if not coordinates or not _matches_country(place, country):
            continue
        if place.get("businessStatus") in {"CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY", "FUTURE_OPENING"}:
            continue
        return _place_summary(place, origin)
    return None


def expand_map_link(code: str) -> str | None:
    """Google'ın yönlendirme hedefini, hedefe istek göndermeden oku."""
    try:
        response = httpx.get(
            f"https://maps.app.goo.gl/{code}", follow_redirects=False, timeout=6,
        )
    except httpx.RequestError:
        raise APIError("Google Maps bağlantısı alınamadı.") from None
    target = response.headers.get("location", "")
    if response.is_redirect and target.startswith(("https://www.google.com/maps/", "https://maps.google.com/")):
        return target
    return None


def _photo_url_parts(url) -> tuple[str, str]:
    """Google'ın verdiği resim adresini doğrula. (sunucu, yol) döndürür.

    Yalnızca googleusercontent.com alanındaki https adresleri kabul edilir. Böylece
    sunucu, API cevabında gelen rastgele bir adrese istek atmaz.
    """
    parts = urlsplit(url) if isinstance(url, str) else None
    host = (parts.hostname or "") if parts else ""
    if (
        parts is None
        or parts.scheme != "https"
        or parts.username is not None
        or parts.password is not None
        or parts.port not in (None, 443)
        or not (host == PHOTO_HOST or host.endswith("." + PHOTO_HOST))
    ):
        raise APIError(f"{SERVICE} geçersiz bir fotoğraf adresi döndürdü.")
    path = parts.path or "/"
    return host, f"{path}?{parts.query}" if parts.query else path


def get_place_photo(name: str, max_width: int) -> tuple[str, bytes]:
    """Bir mekân fotoğrafını sunucu tarafında indir. (içerik türü, baytlar) döndürür.

    API anahtarı yalnızca Google Places'e gider, resim sunucusuna ve tarayıcıya gitmez.
    """
    if not re.fullmatch(PHOTO_NAME_PATTERN, name or ""):
        raise ValueError("Geçersiz fotoğraf adı.")
    if not PHOTO_MIN_WIDTH <= max_width <= PHOTO_MAX_WIDTH:
        raise ValueError("Geçersiz fotoğraf genişliği.")

    data = request_json(
        SERVICE,
        HOST,
        f"/v1/{name}/media",
        params={"maxWidthPx": max_width, "skipHttpRedirect": "true"},
        headers={"X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY")},
    )
    host, path = _photo_url_parts(data.get("photoUri"))
    content_type, body = request_bytes(SERVICE, host, path, max_bytes=MAX_PHOTO_BYTES)
    if content_type not in PHOTO_CONTENT_TYPES:
        raise APIError(f"{SERVICE} beklenmeyen bir dosya türü döndürdü.")
    return content_type, body
