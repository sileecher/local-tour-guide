"""Frontend için tur verisi sunan HTTP API."""

import json
import os
from datetime import datetime
from pathlib import Path
from typing import Annotated, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, NaiveDatetime

from . import gemini, geoapify, google_places, open_meteo
from ._http import APIError

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

app = FastAPI(title="Local Tour Guide API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

SearchText = Annotated[str, Query(min_length=1, pattern=r"\S")]
OptionalSearchText = Annotated[str | None, Query(min_length=1, pattern=r"\S")]
Latitude = Annotated[float, Query(ge=-90, le=90)]
Longitude = Annotated[float, Query(ge=-180, le=180)]
Category = Literal["eat", "shop", "visit"]
Language = Literal["tr", "en"]
CATEGORY_TYPES = {
    "eat": {
        "food", "restaurant", "cafe", "coffee_shop", "coffee_roastery", "tea_house", "bakery",
        "bar", "pub", "wine_bar", "ice_cream_shop", "dessert_shop", "pastry_shop", "confectionery",
        "donut_shop", "juice_shop", "deli", "meal_takeaway", "meal_delivery",
        "fast_food_restaurant", "turkish_restaurant", "kebab_shop", "pizza_restaurant",
        "hamburger_restaurant", "seafood_restaurant", "steak_house",
        "breakfast_restaurant", "brunch_restaurant", "sandwich_shop",
    },
    "shop": {
        "store", "book_store", "shopping_mall", "shopping_center", "market", "flea_market",
        "supermarket", "grocery_store", "convenience_store", "department_store", "discount_store",
        "clothing_store", "shoe_store", "boutique", "gift_shop", "jewelry_store",
        "electronics_store", "cell_phone_store", "home_goods_store", "furniture_store",
        "hardware_store", "florist", "sporting_goods_store", "toy_store", "pet_store",
    },
    "visit": {
        "tourist_attraction", "park", "garden", "botanical_garden", "national_park", "state_park",
        "wildlife_park", "picnic_ground", "hiking_area", "beach", "marina", "plaza",
        "museum", "art_museum", "history_museum", "art_gallery", "cultural_center",
        "performing_arts_theater", "amphitheater", "opera_house", "concert_hall", "library",
        "historical_landmark", "historical_place", "cultural_landmark", "monument", "castle",
        "mosque", "church", "synagogue", "monastery", "shrine", "place_of_worship",
        "aquarium", "zoo", "planetarium", "amusement_park", "observation_deck", "scenic_spot",
        "stadium", "spa", "visitor_center",
    },
}
# Nearby Search yalnızca Google'ın filtrelenebilir (Table A) türlerini kabul eder.
NOT_FILTERABLE_TYPES = {"food", "place_of_worship", "shopping_center", "boutique", "amphitheater"}
NEARBY_TYPES = {
    category: sorted(types - NOT_FILTERABLE_TYPES) for category, types in CATEGORY_TYPES.items()
}
MINUTES_IN_WEEK = 7 * 24 * 60


class VisitTipRequest(BaseModel):
    category: Category
    visit_at: NaiveDatetime
    walking_minutes: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    temperature_celsius: float | None = Field(default=None, allow_inf_nan=False)
    precipitation_probability: int | None = Field(default=None, ge=0, le=100)
    wind_speed_kmh: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    weather_description: str | None = Field(default=None, max_length=80)
    place_name: str | None = Field(default=None, max_length=120)
    place_type: str | None = Field(default=None, max_length=80)
    lang: Language | None = None


def _minute_of_week(point: dict) -> int:
    return (point.get("day", 0) * 24 + point.get("hour", 0)) * 60 + point.get("minute", 0)


def _open_at(hours: dict | None, visit: datetime | None) -> bool | None:
    periods = (hours or {}).get("periods")
    if visit is None or not periods:
        return None
    # Google Places numbers Sunday as 0.
    minute = _minute_of_week({
        "day": (visit.weekday() + 1) % 7,
        "hour": visit.hour,
        "minute": visit.minute,
    })
    for period in periods:
        if "close" not in period:
            return True  # Google omits the closing time for 24-hour places.
        start = _minute_of_week(period["open"])
        end = _minute_of_week(period["close"])
        if end < start:
            end += MINUTES_IN_WEEK
        if start <= minute < end or start <= minute + MINUTES_IN_WEEK < end:
            return True
    return False


@app.exception_handler(APIError)
def handle_api_error(request: Request, error: APIError) -> JSONResponse:
    """Dış servis hatalarını 502 olarak döndür. Mesajlar anahtar içermez."""
    return JSONResponse(status_code=502, content={"detail": str(error)})


@app.get("/api/map-config")
def map_config(request: Request, response: Response) -> dict[str, str | None]:
    """Maps tarayıcı anahtarını, yerel geliştirme seçeneğini dikkate alarak döndür."""
    response.headers["Cache-Control"] = "no-store"
    browser_key = os.getenv("GOOGLE_MAPS_BROWSER_KEY", "").strip()
    server_keys = {
        os.getenv(name, "").strip()
        for name in ("GEOAPIFY_API_KEY", "GEMINI_API_KEY")
    }
    # Allow the Places key only for opt-in development from the app's own loopback origin.
    shared_key_allowed = (
        os.getenv("GOOGLE_MAPS_ALLOW_LOCAL_SHARED_KEY") == "1"
        and request.client is not None
        and request.client.host in {"127.0.0.1", "::1"}
        and request.url.hostname in {"localhost", "127.0.0.1", "::1"}
        and request.headers.get("sec-fetch-site") == "same-origin"
        and request.headers.get("referer", "").startswith(str(request.base_url))
        and not {"forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto"}.intersection(request.headers)
    )
    if not shared_key_allowed:
        server_keys.add(os.getenv("GOOGLE_PLACES_API_KEY", "").strip())
    return {"browser_key": browser_key if browser_key and browser_key not in server_keys else None}


@app.get("/api/location")
def location(q: SearchText) -> dict:
    """Aranan yerin koordinatlarını döndür."""
    coordinates = geoapify.geocode_location(q)
    if coordinates is None:
        raise HTTPException(status_code=404, detail="Konum bulunamadı.")
    return coordinates


@app.get("/api/reverse-location")
def reverse_location(lat: Latitude, lon: Longitude, lang: Language = "tr") -> dict[str, str | None]:
    """Koordinat için okunabilir semt/ilçe etiketi döndür."""
    label = geoapify.reverse_geocode(lat, lon, language=lang)
    return {"label": label}


@app.get("/api/places")
def places(
    lat: Latitude,
    lon: Longitude,
    q: OptionalSearchText = None,
    category: Category | None = None,
    at: datetime | None = None,
    lang: Language = "tr",
) -> list[dict]:
    """Eşleşen yakın mekânları mesafeye göre sırala."""
    if at is not None and at.tzinfo is not None:
        raise HTTPException(status_code=422, detail="Ziyaret saatini İstanbul yerel saatiyle girin.")
    if q is None and category is None:
        raise HTTPException(status_code=422, detail="Bir arama metni veya kategori girin.")

    origin = {"latitude": lat, "longitude": lon}
    if q is None:
        matches = google_places.search_nearby(origin, NEARBY_TYPES[category], language=lang)
    elif lang == "tr":
        matches = google_places.search_places(q.strip(), origin=origin)
    else:
        matches = google_places.search_places(q.strip(), origin=origin, language=lang)
    results = []
    for place in matches:
        if category is not None and CATEGORY_TYPES[category].isdisjoint(place["types"]):
            continue
        if place["business_status"] in {"CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY", "FUTURE_OPENING"}:
            continue
        is_open = _open_at(place["opening_hours"], at)
        if is_open is not False:
            results.append({
                "place_id": place["place_id"],
                "name": place["name"],
                "address": place["address"],
                "location": place["location"],
                "distance_meters": place["distance_meters"],
                "type": place["type"],
                "rating": place["rating"],
                "open_at": is_open,
            })
    return results


@app.get("/api/places/{place_id}")
def place_details(place_id: str, lang: Language = "tr") -> dict:
    """Seçilen mekânın ayrıntılarını döndür."""
    if lang == "tr":
        return google_places.get_place_details(place_id)
    return google_places.get_place_details(place_id, language=lang)


@app.get("/api/route")
def route(
    origin_lat: Latitude,
    origin_lon: Longitude,
    destination_lat: Latitude,
    destination_lon: Longitude,
) -> dict:
    """İki nokta arasındaki yürüyüş rotasını döndür."""
    walking_route = geoapify.get_walking_route(
        {"latitude": origin_lat, "longitude": origin_lon},
        {"latitude": destination_lat, "longitude": destination_lon},
    )
    if walking_route is None:
        raise HTTPException(status_code=404, detail="Yürüyüş rotası bulunamadı.")
    return walking_route


@app.get("/api/weather")
def weather(lat: Latitude, lon: Longitude) -> list[dict]:
    """Konumun saatlik hava durumu tahminini döndür."""
    return open_meteo.get_hourly_forecast(lat, lon)


@app.post("/api/visit-tip")
def visit_tip(visit: VisitTipRequest) -> dict[str, str]:
    """Seçilen ziyaret için Gemini'den kısa bir hazırlık önerisi al."""
    language = visit.lang or "tr"
    data = visit.model_dump(mode="json", exclude_none=True, exclude={"lang"})
    context = json.dumps(data, ensure_ascii=False)
    if language == "en":
        prompt = (
            "Write a practical preparation tip in English in at most two short sentences for the selected visit. "
            "Category eat is dining, shop is shopping, visit is sightseeing. Time is Türkiye local time. "
            "Use the provided place type, walking duration, or weather forecast if helpful. "
            "Do not guess missing details or invent opening hours, prices, or events.\n"
            f"Visit data: {context}"
        )
        return {"tip": gemini.generate_text(prompt, language="en").strip()}

    prompt = (
        "Seçilen ziyaret için Türkçe, en fazla iki kısa cümleyle pratik bir hazırlık önerisi yaz. "
        "Kategori eat ise yeme içme, shop ise alışveriş, visit ise gezidir. Saat Türkiye yerel saatidir. "
        "Verilen mekân türü, yürüyüş süresi veya hava tahminini yararlıysa kullan. "
        "Eksik verileri tahmin etme. Verilmeyen mekân adı, çalışma saati, fiyat veya etkinlik uydurma.\n"
        f"Ziyaret verileri: {context}"
    )
    return {"tip": gemini.generate_text(prompt).strip()}


frontend = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
