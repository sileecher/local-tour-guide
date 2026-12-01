"""Frontend için tur verisi sunan HTTP API."""

from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import geoapify, google_places, open_meteo
from ._http import APIError

app = FastAPI(title="Local Tour Guide API")

# Frontend ayrı bir adresten açılan statik bir sayfa; tarayıcı isteklerine izin ver.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET"])

SearchText = Annotated[str, Query(min_length=1, pattern=r"\S")]
Latitude = Annotated[float, Query(ge=-90, le=90)]
Longitude = Annotated[float, Query(ge=-180, le=180)]


@app.exception_handler(APIError)
def handle_api_error(request: Request, error: APIError) -> JSONResponse:
    """Dış servis hatalarını 502 olarak döndür. Mesajlar anahtar içermez."""
    return JSONResponse(status_code=502, content={"detail": str(error)})


@app.get("/api/location")
def location(q: SearchText) -> dict:
    """Aranan yerin koordinatlarını döndür."""
    coordinates = geoapify.geocode_location(q)
    if coordinates is None:
        raise HTTPException(status_code=404, detail="Konum bulunamadı.")
    return coordinates


@app.get("/api/places")
def places(q: SearchText) -> list[dict]:
    """Arama metnine uyan mekânları döndür."""
    return google_places.search_places(q)


@app.get("/api/places/{place_id}")
def place_details(place_id: str) -> dict:
    """Seçilen mekânın ayrıntılarını döndür."""
    return google_places.get_place_details(place_id)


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
