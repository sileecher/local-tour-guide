from urllib.parse import quote

from ._http import request_json, require_env

SERVICE = "Google Places"
HOST = "places.googleapis.com"
LOCALE = {"languageCode": "tr", "regionCode": "TR"}
SEARCH_FIELDS = (
    "places.id,places.displayName.text,places.formattedAddress,"
    "places.location,places.addressComponents"
)
DETAIL_FIELDS = "rating,userRatingCount,regularOpeningHours,reviews"


def search_places(query: str) -> list[dict]:
    """Türkçe aramanın ilk sayfasındaki Türkiye sonuçlarını döndür."""
    data = request_json(
        SERVICE,
        HOST,
        "/v1/places:searchText",
        headers={
            "X-Goog-Api-Key": require_env(SERVICE, "GOOGLE_PLACES_API_KEY"),
            "X-Goog-FieldMask": SEARCH_FIELDS,
        },
        payload={"textQuery": f"{query}, Türkiye", **LOCALE},
    )
    results = []
    for place in data.get("places", []):
        # regionCode yanıtı yerelleştirir. Ülkeyi adres bileşeninden doğrula.
        in_turkey = any(
            part.get("shortText") == "TR" and "country" in part.get("types", [])
            for part in place.get("addressComponents", [])
        )
        if in_turkey:
            results.append({
                "place_id": place["id"],
                "name": place["displayName"]["text"],
                "address": place.get("formattedAddress"),
                "location": place["location"],
            })
    return results


def get_place_details(place_id: str) -> dict:
    """Seçilen mekânın puanını, çalışma saatlerini ve yorumlarını döndür."""
    data = request_json(
        SERVICE,
        HOST,
        f"/v1/places/{quote(place_id, safe='')}",
        params=LOCALE,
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
