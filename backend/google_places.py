from math import asin, cos, degrees, radians, sin, sqrt
from urllib.parse import quote

from ._http import request_json, require_env

SERVICE = "Google Places"
HOST = "places.googleapis.com"
LOCALE = {"languageCode": "tr", "regionCode": "TR"}
SEARCH_FIELDS = (
    "places.id,places.displayName.text,places.formattedAddress,"
    "places.location,places.addressComponents"
)
NEARBY_FIELDS = (
    ",places.types,places.primaryTypeDisplayName.text,places.rating,"
    "places.regularOpeningHours.periods,places.businessStatus"
)
DETAIL_FIELDS = "rating,userRatingCount,regularOpeningHours,reviews"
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
    return {"languageCode": language, "regionCode": "TR"}


def search_places(
    query: str,
    *,
    origin: dict[str, float] | None = None,
    language: str = "tr",
    radius_meters: int = SEARCH_RADIUS_METERS,
) -> list[dict]:
    """Türkiye'deki eşleşmeleri, konum verilirse en yakın olanlardan başlayarak döndür."""
    fields = SEARCH_FIELDS
    payload = {"textQuery": f"{query}, Türkiye", **_locale(language)}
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
            "includedTypes": included_types,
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
    for place in data.get("places", []):
        # regionCode yanıtı yerelleştirir. Ülkeyi adres bileşeninden doğrula.
        in_turkey = any(
            part.get("shortText") == "TR" and "country" in part.get("types", [])
            for part in place.get("addressComponents", [])
        )
        coordinates = place.get("location")
        if not in_turkey or not coordinates:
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
            )
        results.append(result)

    if origin is not None:
        results.sort(key=lambda place: place["distance_meters"])
    return results


def get_place_details(place_id: str, *, language: str = "tr") -> dict:
    """Seçilen mekânın puanını, çalışma saatlerini ve yorumlarını döndür."""
    data = request_json(
        SERVICE,
        HOST,
        f"/v1/places/{quote(place_id, safe='')}",
        params=_locale(language),
        headers={
            "X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY"),
            "X-Goog-FieldMask": DETAIL_FIELDS,
        },
    )
    return {
        "rating": data.get("rating"),
        "user_rating_count": data.get("userRatingCount"),
        "opening_hours": data.get("regularOpeningHours"),
        "reviews": data.get("reviews", []),
    }


def resolve_place(
    query: str, *, origin: dict[str, float] | None = None, language: str = "tr"
) -> dict | None:
    """Sohbetten seçilen tek bir mekânı Türkiye genelinde veya konum öncelikli bul."""
    payload: dict = {
        "textQuery": f"{query}, Türkiye",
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
    for place in data.get("places", []):
        in_turkey = any(
            part.get("shortText") == "TR" and "country" in part.get("types", [])
            for part in place.get("addressComponents", [])
        )
        coordinates = place.get("location")
        if not in_turkey or not coordinates:
            continue
        if place.get("businessStatus") in {"CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY", "FUTURE_OPENING"}:
            continue
        distance = round(_distance_meters(origin, coordinates)) if origin is not None else None
        return {
            "place_id": place["id"],
            "name": place["displayName"]["text"],
            "address": place.get("formattedAddress"),
            "location": coordinates,
            "distance_meters": distance,
            "type": place.get("primaryTypeDisplayName", {}).get("text"),
            "types": place.get("types", []),
            "rating": place.get("rating"),
            "opening_hours": place.get("regularOpeningHours"),
            "business_status": place.get("businessStatus"),
        }
    return None
