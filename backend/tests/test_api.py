import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.api import app
from backend._http import APIError

SULTANAHMET = {"latitude": 41.0055, "longitude": 28.9768}


class APITests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def mock(self, target, **kwargs):
        patcher = patch(f"backend.{target}", autospec=True, **kwargs)
        mocked = patcher.start()
        self.addCleanup(patcher.stop)
        return mocked

    def test_location_returns_coordinates(self):
        geocode = self.mock("geoapify.geocode_location", return_value=SULTANAHMET)
        response = self.client.get("/api/location", params={"q": "Sultanahmet, İstanbul"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), SULTANAHMET)
        geocode.assert_called_once_with("Sultanahmet, İstanbul")

    def test_unknown_location_returns_404(self):
        self.mock("geoapify.geocode_location", return_value=None)
        response = self.client.get("/api/location", params={"q": "Eşleşmeyen yer"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Konum bulunamadı."})

    def test_places_returns_search_results(self):
        results = [{
            "place_id": "place-123", "name": "Sultanahmet Camii",
            "address": "Sultanahmet, Fatih/İstanbul", "location": SULTANAHMET,
        }]
        search = self.mock("google_places.search_places", return_value=results)
        response = self.client.get("/api/places", params={"q": "İstanbul camileri"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), results)
        search.assert_called_once_with("İstanbul camileri")

    def test_place_details_uses_place_id_from_path(self):
        details = {
            "rating": 4.7, "user_rating_count": 42,
            "opening_hours": {"weekdayDescriptions": ["Pazartesi: 09:00–17:00"]},
            "reviews": [{"rating": 5, "text": {"text": "Çok güzel", "languageCode": "tr"}}],
        }
        get_details = self.mock("google_places.get_place_details", return_value=details)
        response = self.client.get("/api/places/place-123")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), details)
        get_details.assert_called_once_with("place-123")

    def test_route_passes_origin_and_destination(self):
        walking_route = {"distance_meters": 620, "duration_minutes": 7.5}
        get_route = self.mock("geoapify.get_walking_route", return_value=walking_route)
        response = self.client.get("/api/route", params={
            "origin_lat": 41.0055, "origin_lon": 28.9768,
            "destination_lat": 41.0092, "destination_lon": 28.9749,
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), walking_route)
        get_route.assert_called_once_with(
            SULTANAHMET, {"latitude": 41.0092, "longitude": 28.9749},
        )

    def test_missing_route_returns_404(self):
        self.mock("geoapify.get_walking_route", return_value=None)
        response = self.client.get("/api/route", params={
            "origin_lat": 41.0055, "origin_lon": 28.9768,
            "destination_lat": 41.0092, "destination_lon": 28.9749,
        })
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Yürüyüş rotası bulunamadı."})

    def test_weather_returns_hourly_forecast(self):
        rows = [{
            "time": "2026-11-29T10:00", "temperature_celsius": 12.5,
            "precipitation_probability": 20,
        }]
        forecast = self.mock("open_meteo.get_hourly_forecast", return_value=rows)
        response = self.client.get("/api/weather", params={"lat": 41.0055, "lon": 28.9768})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), rows)
        forecast.assert_called_once_with(41.0055, 28.9768)

    def test_invalid_parameters_return_422_without_calling_providers(self):
        geocode = self.mock("geoapify.geocode_location")
        search = self.mock("google_places.search_places")
        get_route = self.mock("geoapify.get_walking_route")
        forecast = self.mock("open_meteo.get_hourly_forecast")
        for url, params in (
            ("/api/location", {}),
            ("/api/location", {"q": ""}),
            ("/api/places", {"q": "   "}),
            ("/api/route", {"origin_lat": 41, "origin_lon": 29, "destination_lat": 41}),
            ("/api/weather", {"lat": 91, "lon": 29}),
            ("/api/weather", {"lat": 41, "lon": "doğu"}),
        ):
            with self.subTest(url=url, params=params):
                self.assertEqual(self.client.get(url, params=params).status_code, 422)
        for provider in (geocode, search, get_route, forecast):
            provider.assert_not_called()

    def test_provider_error_returns_502_with_safe_message(self):
        self.mock(
            "google_places.search_places",
            side_effect=APIError("Google Places isteği başarısız (HTTP 401)."),
        )
        response = self.client.get("/api/places", params={"q": "müze"})
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json(), {"detail": "Google Places isteği başarısız (HTTP 401)."})

    def test_frontend_on_another_origin_can_read_responses(self):
        self.mock("open_meteo.get_hourly_forecast", return_value=[])
        response = self.client.get(
            "/api/weather", params={"lat": 41, "lon": 29},
            headers={"Origin": "http://localhost:5500"},
        )
        self.assertEqual(response.headers["access-control-allow-origin"], "*")
