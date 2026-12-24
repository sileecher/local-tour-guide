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
from ._http import APIError, RouteTooLong
from .settings import search_country

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
search_country()  # Reject invalid search restrictions at startup.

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
SearchRadius = Annotated[int, Query(ge=500, le=10_000)]
SortOrder = Literal["distance", "rating"]
TravelMode = Literal["walk", "bicycle", "drive"]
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
NOT_FILTERABLE_TYPES = {
    "food", "place_of_worship", "shopping_center", "boutique", "amphitheater",
    "monastery", "shrine",
}
NEARBY_TYPES = {
    category: sorted(types - NOT_FILTERABLE_TYPES) for category, types in CATEGORY_TYPES.items()
}
MUSEUM_TYPES = ["museum", "art_museum", "history_museum"]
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


class ItineraryWaypoint(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class ItineraryRouteRequest(BaseModel):
    waypoints: list[ItineraryWaypoint] = Field(min_length=2, max_length=8)
    mode: TravelMode = "walk"


class ChatMessage(BaseModel):
    role: Literal["user", "model"]
    text: str = Field(min_length=1, max_length=2000)


class ChatOrigin(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    label: str | None = Field(default=None, max_length=160)


class ChatPlaceSummary(BaseModel):
    place_id: str = Field(min_length=1, max_length=200)
    name: str = Field(min_length=1, max_length=160)
    type: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=240)
    distance_meters: int | None = Field(default=None, ge=0)
    rating: float | None = Field(default=None, ge=0, le=5)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=24)
    lang: Language = "tr"
    origin: ChatOrigin | None = None
    visit_at: NaiveDatetime | None = None
    category: Category | None = None
    places: list[ChatPlaceSummary] = Field(default_factory=list, max_length=15)
    visited_places: list[str] = Field(default_factory=list, max_length=50)


def _infer_category(types: list[str]) -> Category:
    type_set = set(types)
    for category in ("eat", "visit", "shop"):
        if not CATEGORY_TYPES[category].isdisjoint(type_set):
            return category
    return "visit"


def _parse_chat_payload(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        return {"reply": raw_text.strip(), "recommendations": []}
    if not isinstance(parsed, dict):
        return {"reply": raw_text.strip(), "recommendations": []}

    reply = parsed.get("reply")
    if not isinstance(reply, str) or not reply.strip():
        reply = raw_text.strip()
    else:
        reply = reply.strip()

    recommendations = []
    raw_recs = parsed.get("recommendations")
    if isinstance(raw_recs, list):
        for item in raw_recs:
            if not isinstance(item, dict):
                continue
            name = item.get("name")
            search_query = item.get("search_query") or name
            if not isinstance(name, str) or not name.strip():
                continue
            place_id = item.get("place_id")
            if not isinstance(place_id, str) or not place_id.strip():
                place_id = None
            category = item.get("category")
            if category not in {"eat", "shop", "visit"}:
                category = None
            reason = item.get("reason")
            recommendations.append({
                "place_id": place_id.strip() if place_id else None,
                "name": name.strip()[:120],
                "search_query": str(search_query).strip()[:160],
                "category": category,
                "reason": reason.strip()[:180] if isinstance(reason, str) and reason.strip() else None,
            })
            if len(recommendations) >= 3:
                break
    return {"reply": reply, "recommendations": recommendations}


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
    """Ulaşım sınırı ve dış servis hatalarını anahtarları göstermeden döndür."""
    if isinstance(error, RouteTooLong):
        return JSONResponse(status_code=422, content={"code": "route_too_long", "detail": str(error)})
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


@app.get("/api/map-link")
def map_link(code: Annotated[str, Query(pattern=r"^[A-Za-z0-9_-]{5,80}$")]) -> dict:
    """Kısa Google Maps bağlantısının koordinat içeren hedefini al."""
    target = google_places.expand_map_link(code)
    if not target:
        raise HTTPException(status_code=404, detail="Harita bağlantısı çözülemedi.")
    return {"url": target}


@app.get("/api/location")
def location(q: SearchText, lang: Language = "tr") -> dict:
    """Aranan yerin koordinatlarını döndür."""
    coordinates = geoapify.geocode_location(q, language=lang)
    if coordinates is None:
        raise HTTPException(status_code=404, detail="Konum bulunamadı.")
    return coordinates


@app.get("/api/reverse-location")
def reverse_location(lat: Latitude, lon: Longitude, lang: Language = "tr") -> dict[str, str | None]:
    """Koordinat için okunabilir semt/ilçe etiketi döndür."""
    return geoapify.reverse_geocode(lat, lon, language=lang)


@app.get("/api/places")
def places(
    lat: Latitude,
    lon: Longitude,
    q: OptionalSearchText = None,
    category: Category | None = None,
    at: datetime | None = None,
    lang: Language = "tr",
    radius_meters: SearchRadius = google_places.SEARCH_RADIUS_METERS,
    sort: SortOrder = "distance",
) -> list[dict]:
    """Eşleşen yakın mekânları mesafeye veya puana göre sırala."""
    if at is not None and at.tzinfo is not None:
        raise HTTPException(status_code=422, detail="Ziyaret saatini mekânın yerel saatiyle girin.")
    if q is None and category is None:
        raise HTTPException(status_code=422, detail="Bir arama metni veya kategori girin.")

    origin = {"latitude": lat, "longitude": lon}
    museum_search = category == "visit" and (q or "").strip().casefold() in {"museum", "müze"}
    if museum_search:
        matches = google_places.search_nearby(
            origin, MUSEUM_TYPES, language=lang, radius_meters=radius_meters, primary_only=True,
        )
    elif q is None:
        matches = google_places.search_nearby(
            origin, NEARBY_TYPES[category], language=lang, radius_meters=radius_meters,
        )
    elif lang == "tr":
        matches = google_places.search_places(q.strip(), origin=origin, radius_meters=radius_meters)
    else:
        matches = google_places.search_places(
            q.strip(), origin=origin, language=lang, radius_meters=radius_meters,
        )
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
                "timezone": place.get("timezone"),
            })
    if sort == "rating":
        # Puansız mekânlar sona; eşit puanda yakın olan önce gelir.
        results.sort(key=lambda place: (
            place["rating"] is None, -(place["rating"] or 0), place["distance_meters"],
        ))
    return results


@app.get("/api/places/resolve")
def resolve_place(
    q: SearchText,
    lat: Latitude | None = None,
    lon: Longitude | None = None,
    at: datetime | None = None,
    lang: Language = "tr",
) -> dict:
    """Sohbetten veya isimle seçilen tek bir mekânın ayrıntılı özetini döndür."""
    if at is not None and at.tzinfo is not None:
        raise HTTPException(status_code=422, detail="Ziyaret saatini mekânın yerel saatiyle girin.")
    if (lat is None) != (lon is None):
        raise HTTPException(status_code=422, detail="Enlem ve boylam birlikte verilmelidir.")

    origin = {"latitude": lat, "longitude": lon} if lat is not None and lon is not None else None
    place = google_places.resolve_place(q.strip(), origin=origin, language=lang)
    if place is None:
        raise HTTPException(status_code=404, detail="Mekân bulunamadı.")
    return _selected_place(place, at)


def _selected_place(place: dict, at: datetime | None) -> dict:
    closed = place["business_status"] in {"CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY", "FUTURE_OPENING"}
    return {
        "place_id": place["place_id"],
        "name": place["name"],
        "address": place["address"],
        "location": place["location"],
        "distance_meters": place["distance_meters"],
        "type": place["type"],
        "rating": place["rating"],
        "open_at": False if closed else _open_at(place["opening_hours"], at),
        "timezone": place.get("timezone"),
        "category": _infer_category(place["types"]),
    }


PhotoName = Annotated[str, Query(pattern=f"^{google_places.PHOTO_NAME_PATTERN}$")]
PhotoWidth = Annotated[
    int, Query(ge=google_places.PHOTO_MIN_WIDTH, le=google_places.PHOTO_MAX_WIDTH)
]


# Bu rota {place_id} rotasından önce tanımlanmalı, yoksa "photo" bir yer kimliği sanılır.
@app.get("/api/places/photo")
def place_photo(name: PhotoName, max_width: PhotoWidth = 800) -> Response:
    """Mekân fotoğrafını sunucu üzerinden ver, Google API anahtarı tarayıcıya gitmesin."""
    content_type, body = google_places.get_place_photo(name, max_width)
    return Response(
        content=body,
        media_type=content_type,
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/api/places/{place_id}")
def place_details(
    place_id: str, lang: Language = "tr", at: NaiveDatetime | None = None,
    lat: Latitude | None = None, lon: Longitude | None = None,
) -> dict:
    """Ziyaret saati verilirse kayıtlı veya paylaşılan mekânı güncel konuma göre de hesapla."""
    if (lat is None) != (lon is None):
        raise HTTPException(status_code=422, detail="Enlem ve boylam birlikte verilmelidir.")
    if at is not None:
        origin = {"latitude": lat, "longitude": lon} if lat is not None else None
        details = google_places.get_place_details(place_id, language=lang, include_place=True, origin=origin)
        details["place"] = _selected_place(details["place"], at)
        return details
    if lang == "tr":
        return google_places.get_place_details(place_id)
    return google_places.get_place_details(place_id, language=lang)


@app.get("/api/route")
def route(
    origin_lat: Latitude,
    origin_lon: Longitude,
    destination_lat: Latitude,
    destination_lon: Longitude,
    mode: TravelMode = "walk",
) -> dict:
    """İki nokta arasındaki yürüyüş, bisiklet veya araç rotasını döndür."""
    walking_route = geoapify.get_walking_route(
        {"latitude": origin_lat, "longitude": origin_lon},
        {"latitude": destination_lat, "longitude": destination_lon},
        mode=mode,
    )
    if walking_route is None:
        raise HTTPException(status_code=404, detail="Rota bulunamadı.")
    return walking_route


@app.post("/api/itinerary-route")
def itinerary_route(body: ItineraryRouteRequest) -> dict:
    """Çok duraklı rotanın toplam süresini, mesafesini ve etaplarını döndür."""
    walking_route = geoapify.get_multi_stop_walking_route(
        [point.model_dump() for point in body.waypoints], mode=body.mode,
    )
    if walking_route is None:
        raise HTTPException(status_code=404, detail="Rota bulunamadı.")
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
            "Category eat is dining, shop is shopping, visit is sightseeing. Use the local time at the venue. "
            "Use the provided place type, walking duration, or weather forecast if helpful. "
            "Do not guess missing details or invent opening hours, prices, or events.\n"
            f"Visit data: {context}"
        )
        return {"tip": gemini.generate_text(prompt, language="en").strip()}

    prompt = (
        "Seçilen ziyaret için Türkçe, en fazla iki kısa cümleyle pratik bir hazırlık önerisi yaz. "
        "Kategori eat ise yeme içme, shop ise alışveriş, visit ise gezidir. Ziyaret saati mekânın yerel saatidir. "
        "Verilen mekân türü, yürüyüş süresi veya hava tahminini yararlıysa kullan. "
        "Eksik verileri tahmin etme. Verilmeyen mekân adı, çalışma saati, fiyat veya etkinlik uydurma.\n"
        f"Ziyaret verileri: {context}"
    )
    return {"tip": gemini.generate_text(prompt).strip()}


@app.post("/api/chat")
def chat(body: ChatRequest) -> dict:
    """Gemini ile etkileşimli yerel rehber sohbeti yap ve seçilebilir mekân önerileri döndür."""
    context = {
        "origin": body.origin.model_dump(exclude_none=True) if body.origin else None,
        "visit_at": body.visit_at.isoformat(timespec="minutes") if body.visit_at else None,
        "category": body.category,
        "current_results": [p.model_dump(exclude_none=True) for p in body.places],
        "already_visited_in_session": body.visited_places,
    }
    context_json = json.dumps(context, ensure_ascii=False)
    schema_hint = (
        '{"reply": "...", "recommendations": ['
        '{"place_id": null, "name": "...", "search_query": "...", "category": "eat|shop|visit", "reason": "..."}'
        "]}"
    )
    country = search_country()
    if body.lang == "en":
        scope = f"Only recommend places in country code {country}. " if country else ""
        instruction = (
            f"You are Local Tour Guide, a concise travel assistant. {scope}"
            "Use the requested destination or the provided origin. Interpret visit times in local time. "
            "Respond ONLY with valid JSON matching this exact shape: "
            f"{schema_hint}\n"
            "Rules:\n"
            "- Write reply and reason in English, concisely (2-4 sentences).\n"
            "- Never recommend any place listed in already_visited_in_session.\n"
            "- If the user asks for options or decides on a venue (either from current_results or another real venue), "
            "put up to 3 concrete venues in recommendations (put the user's chosen venue first).\n"
            "- If a recommendation matches a place in current_results, copy its exact place_id; otherwise set place_id to null "
            "and provide a clear search_query including the city and country.\n"
            "- If the user is just greeting or not asking for a venue yet, set recommendations to [].\n"
            f"Current app context: {context_json}"
        )
    else:
        scope = f"Yalnızca ülke kodu {country} olan yerleri öner. " if country else ""
        instruction = (
            f"Sen Local Tour Guide uygulamasının yerel gezi rehberisin. {scope}"
            "Kullanıcının istediği bölgeyi veya başlangıç konumunu esas al. Saatler mekânın yerel saatidir. "
            "YALNIZCA şu JSON biçiminde geçerli bir yanıt ver: "
            f"{schema_hint}\n"
            "Kurallar:\n"
            "- reply ve reason alanlarını Türkçe ve kısa (2-4 cümle) yaz.\n"
            "- already_visited_in_session listesindeki yerleri ASLA tekrar önerme.\n"
            "- Kullanıcı öneri istediğinde veya bir mekâna karar verdiğinde (current_results içinden ya da başka bir gerçek mekân), "
            "en fazla 3 somut mekânı recommendations dizisine ekle (kullanıcının karar verdiği mekânı ilk sıraya koy).\n"
            "- Öneri current_results içindeki bir mekânla eşleşiyorsa onun tam place_id değerini yaz; değilse place_id null olsun "
            "ve search_query alanına şehir ve ülke içeren net bir arama yaz.\n"
            "- Kullanıcı yalnızca selam veriyorsa veya henüz mekân konuşulmuyorsa recommendations boş dizi [] olsun.\n"
            f"Güncel uygulama bağlamı: {context_json}"
        )

    raw = gemini.generate_chat(
        [m.model_dump() for m in body.messages],
        system_instruction=instruction,
        response_mime_type="application/json",
    )
    return _parse_chat_payload(raw)


frontend = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
