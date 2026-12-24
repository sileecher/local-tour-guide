import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.api import app
from backend._http import APIError

SULTANAHMET = {"latitude": 41.0055, "longitude": 28.9768}
ORIGIN = {"lat": SULTANAHMET["latitude"], "lon": SULTANAHMET["longitude"]}
PLACE = {
    "place_id": "place-123",
    "name": "Sultanahmet Camii",
    "address": "Sultanahmet, Fatih/İstanbul",
    "location": SULTANAHMET,
    "distance_meters": 23,
    "type": "Cami",
    "types": ["mosque"],
    "rating": 4.7,
    "business_status": "OPERATIONAL",
    "opening_hours": None,
}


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
        geocode.assert_called_once_with("Sultanahmet, İstanbul", language="tr")

    def test_unknown_location_returns_404(self):
        self.mock("geoapify.geocode_location", return_value=None)
        response = self.client.get("/api/location", params={"q": "Eşleşmeyen yer"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Konum bulunamadı."})

    def test_places_returns_search_results(self):
        search = self.mock("google_places.search_places", return_value=[PLACE])
        response = self.client.get("/api/places", params={"q": "İstanbul camileri", **ORIGIN})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [{
            "place_id": "place-123", "name": "Sultanahmet Camii",
            "address": "Sultanahmet, Fatih/İstanbul", "location": SULTANAHMET,
            "distance_meters": 23, "type": "Cami", "rating": 4.7, "open_at": None, "timezone": None,
        }])
        search.assert_called_once_with("İstanbul camileri", origin=SULTANAHMET, radius_meters=6000)

    def test_foreign_visit_uses_the_same_local_hour_in_search_and_details(self):
        paris = {"latitude": 48.86, "longitude": 2.33}
        place = {
            **PLACE, "place_id": "paris", "name": "Musée", "location": paris, "types": ["museum"],
            "timezone": "Europe/Paris", "opening_hours": {"periods": [{
                "open": {"day": 4, "hour": 10}, "close": {"day": 4, "hour": 11},
            }]},
        }
        self.mock("google_places.search_nearby", return_value=[place])
        self.mock("google_places.get_place_details", side_effect=lambda *args, **kwargs: {"place": place})
        for hour, is_open in ((10, True), (11, False)):
            at = f"2026-12-24T{hour}:00"
            results = self.client.get("/api/places", params={
                "lat": 48.86, "lon": 2.33, "category": "visit", "at": at,
            }).json()
            self.assertEqual(len(results), int(is_open))
            if is_open:
                self.assertEqual(results[0]["timezone"], "Europe/Paris")
            detail = self.client.get("/api/places/paris", params={"at": at}).json()["place"]
            self.assertEqual(detail["timezone"], "Europe/Paris")
            self.assertIs(detail["open_at"], is_open)

    def test_places_filters_category_and_hours_across_the_week_boundary(self):
        overnight = {"periods": [{
            "open": {"day": 6, "hour": 22, "minute": 0},
            "close": {"day": 0, "hour": 2, "minute": 0},
        }]}
        self.mock("google_places.search_places", return_value=[
            {**PLACE, "place_id": "overnight", "opening_hours": overnight},
            {**PLACE, "place_id": "unknown-hours"},
            {**PLACE, "place_id": "wrong-category", "types": ["cafe"]},
            {**PLACE, "place_id": "permanently-closed", "business_status": "CLOSED_PERMANENTLY"},
        ])
        params = {"q": "tourist attractions", **ORIGIN, "category": "visit"}
        response = self.client.get("/api/places", params={**params, "at": "2026-12-06T01:00"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [(place["place_id"], place["open_at"]) for place in response.json()],
            [("overnight", True), ("unknown-hours", None)],
        )

        response = self.client.get("/api/places", params={**params, "at": "2026-12-06T02:00"})
        self.assertEqual([place["place_id"] for place in response.json()], ["unknown-hours"])

    def test_empty_opening_periods_are_treated_as_unknown_not_closed(self):
        self.mock("google_places.search_places", return_value=[
            {**PLACE, "place_id": "empty-periods", "opening_hours": {"periods": []}},
            {**PLACE, "place_id": "plaza-spot", "types": ["plaza"], "opening_hours": None},
        ])
        response = self.client.get(
            "/api/places",
            params={"q": "meydan", **ORIGIN, "category": "visit", "at": "2026-12-06T12:00"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [(p["place_id"], p["open_at"]) for p in response.json()],
            [("empty-periods", None), ("plaza-spot", None)],
        )

    def test_category_without_name_uses_nearby_search_for_valid_types(self):
        text_search = self.mock("google_places.search_places")
        nearby = self.mock("google_places.search_nearby", return_value=[PLACE])
        response = self.client.get(
            "/api/places", params={**ORIGIN, "category": "visit", "lang": "en"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual([place["place_id"] for place in response.json()], ["place-123"])
        text_search.assert_not_called()
        origin, included_types = nearby.call_args.args
        self.assertEqual(origin, SULTANAHMET)
        self.assertEqual(nearby.call_args.kwargs, {"language": "en", "radius_meters": 6000})
        self.assertIn("museum", included_types)
        self.assertLessEqual(len(included_types), 50)
        self.assertTrue({"place_of_worship", "amphitheater"}.isdisjoint(included_types))

    def test_places_sort_by_rating_puts_unrated_last_and_breaks_ties_by_distance(self):
        nearby = self.mock("google_places.search_nearby", return_value=[
            {**PLACE, "place_id": "unrated", "distance_meters": 50, "rating": None},
            {**PLACE, "place_id": "good", "distance_meters": 100, "rating": 4.2},
            {**PLACE, "place_id": "best-near", "distance_meters": 300, "rating": 4.8},
            {**PLACE, "place_id": "best-far", "distance_meters": 900, "rating": 4.8},
        ])
        params = {**ORIGIN, "category": "visit", "radius_meters": 2000}
        response = self.client.get("/api/places", params={**params, "sort": "rating"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [place["place_id"] for place in response.json()],
            ["best-near", "best-far", "good", "unrated"],
        )
        self.assertEqual(nearby.call_args.kwargs["radius_meters"], 2000)

        response = self.client.get("/api/places", params=params)
        self.assertEqual(
            [place["place_id"] for place in response.json()],
            ["unrated", "good", "best-near", "best-far"],
        )

    def test_places_forwards_radius_to_text_search(self):
        search = self.mock("google_places.search_places", return_value=[])
        response = self.client.get("/api/places", params={"q": "müze", **ORIGIN, "radius_meters": 500})
        self.assertEqual(response.status_code, 200)
        search.assert_called_once_with("müze", origin=SULTANAHMET, radius_meters=500)

    def test_museum_suggestions_use_primary_types_but_named_search_stays_text(self):
        nearby = self.mock("google_places.search_nearby", return_value=[])
        text = self.mock("google_places.search_places", return_value=[])
        for query in ("Müze", "Museum"):
            self.client.get("/api/places", params={**ORIGIN, "q": query, "category": "visit"})
            self.assertTrue(nearby.call_args.kwargs["primary_only"])
            self.assertIn("museum", nearby.call_args.args[1])
        text.assert_not_called()
        self.client.get("/api/places", params={**ORIGIN, "q": "Pera Museum", "category": "visit"})
        text.assert_called_once()

    def test_places_rejects_invalid_radius_and_sort(self):
        nearby = self.mock("google_places.search_nearby")
        for params in (
            {"radius_meters": 499}, {"radius_meters": 10001}, {"radius_meters": "far"},
            {"sort": "name"},
        ):
            with self.subTest(params=params):
                response = self.client.get(
                    "/api/places", params={**ORIGIN, "category": "eat", **params},
                )
                self.assertEqual(response.status_code, 422)
        nearby.assert_not_called()

    def test_routes_forward_the_travel_mode(self):
        walking_route = {"distance_meters": 1800, "duration_minutes": 6.0}
        get_route = self.mock("geoapify.get_walking_route", return_value=walking_route)
        multi = self.mock("geoapify.get_multi_stop_walking_route", return_value={
            "total_distance_meters": 1800, "total_duration_minutes": 6.0, "legs": [],
        })
        route_params = {
            "origin_lat": 41.0055, "origin_lon": 28.9768,
            "destination_lat": 41.0092, "destination_lon": 28.9749,
        }
        waypoints = [SULTANAHMET, {"latitude": 41.0092, "longitude": 28.9749}]
        for mode in ("bicycle", "drive"):
            with self.subTest(mode=mode):
                response = self.client.get("/api/route", params={**route_params, "mode": mode})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(get_route.call_args.kwargs, {"mode": mode})
                response = self.client.post(
                    "/api/itinerary-route", json={"waypoints": waypoints, "mode": mode},
                )
                self.assertEqual(response.status_code, 200)
                multi.assert_called_with(waypoints, mode=mode)

        get_route.reset_mock()
        multi.reset_mock()
        self.assertEqual(
            self.client.get("/api/route", params={**route_params, "mode": "fly"}).status_code, 422,
        )
        self.assertEqual(self.client.post(
            "/api/itinerary-route", json={"waypoints": waypoints, "mode": "fly"},
        ).status_code, 422)
        get_route.assert_not_called()
        multi.assert_not_called()

    def test_places_needs_a_name_or_category(self):
        nearby = self.mock("google_places.search_nearby")
        response = self.client.get("/api/places", params=ORIGIN)
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json(), {"detail": "Bir arama metni veya kategori girin."})
        nearby.assert_not_called()

    def test_closer_places_appear_before_farther_ones(self):
        place = {
            "displayName": {"text": "Kafe"},
            "addressComponents": [{"types": ["country"], "shortText": "TR"}],
            "types": ["cafe"],
            "businessStatus": "OPERATIONAL",
        }
        provider_response = {"places": [
            {**place, "id": "far", "location": {"latitude": 41.0300, "longitude": 28.9768}},
            {**place, "id": "near", "location": {"latitude": 41.0060, "longitude": 28.9768}},
            {**place, "id": "middle", "location": {"latitude": 41.0150, "longitude": 28.9768}},
        ]}
        with patch.dict(os.environ, {"GOOGLE_PLACES_API_KEY": "test-places-key"}), \
                patch("backend._http.HTTPSConnection", autospec=True) as connect:
            response_object = connect.return_value.getresponse.return_value.__enter__.return_value
            response_object.status = 200
            response_object.read.return_value = json.dumps(provider_response).encode("utf-8")
            for params in ({"category": "eat"}, {"q": "kafe", "category": "eat"}):
                with self.subTest(params=params):
                    response = self.client.get("/api/places", params={**ORIGIN, **params})
                    self.assertEqual(response.status_code, 200)
                    places = response.json()
                    self.assertEqual(
                        [place["place_id"] for place in places], ["near", "middle", "far"],
                    )
                    distances = [place["distance_meters"] for place in places]
                    self.assertEqual(distances, sorted(distances))

    def test_reverse_location_returns_label(self):
        reverse = self.mock("geoapify.reverse_geocode", return_value={"label": "Kızılay, Ankara"})
        response = self.client.get("/api/reverse-location", params={**ORIGIN, "lang": "en"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"label": "Kızılay, Ankara"})
        reverse.assert_called_once_with(SULTANAHMET["latitude"], SULTANAHMET["longitude"], language="en")

    def test_places_and_details_forward_english_language(self):
        search = self.mock("google_places.search_places", return_value=[])
        details = self.mock("google_places.get_place_details", return_value={"rating": None, "user_rating_count": None, "opening_hours": None, "reviews": []})
        self.assertEqual(self.client.get("/api/places", params={"q": "cafe", **ORIGIN, "lang": "en"}).status_code, 200)
        search.assert_called_once_with("cafe", origin=SULTANAHMET, language="en", radius_meters=6000)
        self.assertEqual(self.client.get("/api/places/place-123", params={"lang": "en"}).status_code, 200)
        details.assert_called_once_with("place-123", language="en")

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

    def test_saved_place_is_recalculated_for_each_origin_and_visit_time(self):
        data = {
            "id": "museum-1", "displayName": {"text": "Müze"}, "types": ["museum"],
            "location": SULTANAHMET,
            "regularOpeningHours": {"periods": [{
                "open": {"day": 4, "hour": 9}, "close": {"day": 4, "hour": 16},
            }]},
        }
        with patch.dict(os.environ, {"GOOGLE_PLACES_API_KEY": "test-key"}), \
                patch("backend.google_places.request_json", return_value=data) as request:
            for origin, hour, expected_open, distance in (
                (ORIGIN, "12", True, 0),
                ({"lat": 41.0155, "lon": 28.9768}, "23", False, 1112),
                ({}, "16", False, None),
            ):
                response = self.client.get("/api/places/museum-1", params={
                    **origin, "at": f"2026-12-17T{hour}:00",
                })
                place = response.json()["place"]
                self.assertEqual(place["place_id"], "museum-1")
                self.assertEqual(place["distance_meters"], distance)
                self.assertIs(place["open_at"], expected_open)
                self.assertIn("location", request.call_args.kwargs["headers"]["X-Goog-FieldMask"])
        self.assertEqual(self.client.get("/api/places/museum-1?lat=41").status_code, 422)

    def test_map_link_accepts_only_short_codes_and_google_maps_destinations(self):
        with patch("backend.google_places.httpx.get") as get:
            self.assertEqual(self.client.get("/api/map-link?code=bad/path").status_code, 422)
            get.assert_not_called()
            response = get.return_value
            response.is_redirect = True
            response.headers = {"location": "https://example.com/maps/"}
            self.assertEqual(self.client.get("/api/map-link?code=abc123").status_code, 404)
            response.headers = {"location": "https://www.google.com/maps/@41.0,28.9,15z"}
            link = self.client.get("/api/map-link?code=abc123")
            self.assertEqual(link.json()["url"], response.headers["location"])
            get.assert_called_with("https://maps.app.goo.gl/abc123", follow_redirects=False, timeout=6)

    def test_provider_distance_limit_is_actionable_without_returning_the_raw_error(self):
        with patch.dict(os.environ, {"GEOAPIFY_API_KEY": "test-key"}), \
                patch("backend._http.HTTPSConnection", autospec=True) as connect:
            upstream = connect.return_value.getresponse.return_value.__enter__.return_value
            upstream.status = 400
            upstream.read.return_value = b'{"message":"Too long distance between locations. test-key"}'
            response = self.client.get("/api/route", params={
                "origin_lat": 41, "origin_lon": 29, "destination_lat": 39, "destination_lon": 33,
            })
            self.assertEqual(response.status_code, 422)
            self.assertEqual(response.json()["code"], "route_too_long")
            self.assertNotIn("test-key", response.text)

    def test_photo_endpoint_serves_the_image_with_caching_headers(self):
        get_photo = self.mock("google_places.get_place_photo", return_value=("image/jpeg", b"JPEGDATA"))
        name = "places/place-123/photos/AbC_-1"
        response = self.client.get("/api/places/photo", params={"name": name, "max_width": 640})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, b"JPEGDATA")
        self.assertEqual(response.headers["content-type"], "image/jpeg")
        self.assertEqual(response.headers["cache-control"], "public, max-age=86400")
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")
        get_photo.assert_called_once_with(name, 640)

    def test_photo_endpoint_defaults_to_800_pixels_and_is_not_taken_for_a_place_id(self):
        get_photo = self.mock("google_places.get_place_photo", return_value=("image/png", b"PNG"))
        details = self.mock("google_places.get_place_details")
        response = self.client.get("/api/places/photo", params={"name": "places/p/photos/x"})
        self.assertEqual(response.status_code, 200)
        get_photo.assert_called_once_with("places/p/photos/x", 800)
        details.assert_not_called()

    def test_photo_endpoint_validates_name_and_width(self):
        get_photo = self.mock("google_places.get_place_photo")
        invalid = [
            {},
            {"name": "places/p/photos/../../x"},
            {"name": "places/p"},
            {"name": "https://evil.example.com/a.jpg"},
            {"name": "places/p/photos/x\n"},
            {"name": "places/p/photos/x", "max_width": 99},
            {"name": "places/p/photos/x", "max_width": 1201},
            {"name": "places/p/photos/x", "max_width": "wide"},
        ]
        for params in invalid:
            with self.subTest(params=params):
                self.assertEqual(self.client.get("/api/places/photo", params=params).status_code, 422)
        get_photo.assert_not_called()

    def test_photo_endpoint_reports_upstream_failures_as_502(self):
        self.mock("google_places.get_place_photo", side_effect=APIError("Google Places isteği başarısız (HTTP 404)."))
        response = self.client.get("/api/places/photo", params={"name": "places/p/photos/x"})
        self.assertEqual(response.status_code, 502)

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
            SULTANAHMET, {"latitude": 41.0092, "longitude": 28.9749}, mode="walk",
        )

    def test_missing_route_returns_404(self):
        self.mock("geoapify.get_walking_route", return_value=None)
        response = self.client.get("/api/route", params={
            "origin_lat": 41.0055, "origin_lon": 28.9768,
            "destination_lat": 41.0092, "destination_lon": 28.9749,
        })
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Rota bulunamadı."})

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
            ("/api/places", {"q": "   ", **ORIGIN}),
            ("/api/places", {"q": "müze"}),
            ("/api/places", {"q": "müze", **ORIGIN, "lat": 91}),
            ("/api/places", {"q": "müze", **ORIGIN, "category": "invalid"}),
            ("/api/places", {"q": "müze", **ORIGIN, "at": "2026-12-06T01:00Z"}),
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
        response = self.client.get("/api/places", params={"q": "müze", **ORIGIN})
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json(), {"detail": "Google Places isteği başarısız (HTTP 401)."})

    def test_frontend_on_another_origin_can_read_responses(self):
        self.mock("open_meteo.get_hourly_forecast", return_value=[])
        response = self.client.get(
            "/api/weather", params={"lat": 41, "lon": 29},
            headers={"Origin": "http://localhost:5500"},
        )
        self.assertEqual(response.headers["access-control-allow-origin"], "*")

        preflight = self.client.options(
            "/api/visit-tip",
            headers={
                "Origin": "http://localhost:5500",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )
        self.assertEqual(preflight.status_code, 200)
        self.assertIn("POST", preflight.headers["access-control-allow-methods"])

    def test_server_serves_the_frontend_and_its_api_client(self):
        page = self.client.get("/")
        self.assertEqual(page.status_code, 200)
        self.assertIn('src="js/api.js"', page.text)
        self.assertEqual(self.client.get("/js/api.js").status_code, 200)

    def test_map_config_returns_only_a_dedicated_browser_key(self):
        environment = {
            "GOOGLE_PLACES_API_KEY": "places-server-key",
            "GEOAPIFY_API_KEY": "geoapify-server-key",
            "GEMINI_API_KEY": "gemini-server-key",
            "GOOGLE_MAPS_ALLOW_LOCAL_SHARED_KEY": "0",
        }
        for configured, expected in (
            ("", None),
            ("places-server-key", None),
            ("gemini-server-key", None),
            ("maps-browser-key", "maps-browser-key"),
        ):
            with self.subTest(expected=expected), patch.dict(
                os.environ, {**environment, "GOOGLE_MAPS_BROWSER_KEY": configured},
            ):
                self.assertEqual(self.client.get("/api/map-config").json(), {"browser_key": expected})

    def test_shared_places_key_requires_a_same_origin_local_browser(self):
        local_origin = "http://localhost:8000"
        headers = {"sec-fetch-site": "same-origin", "referer": local_origin + "/"}
        local = TestClient(app, base_url=local_origin, client=("127.0.0.1", 42000))
        external = TestClient(app, base_url=local_origin, client=("192.0.2.5", 42000))
        public_host = TestClient(app, base_url="https://guide.example.com", client=("127.0.0.1", 42000))
        environment = {
            "GOOGLE_MAPS_BROWSER_KEY": "places-key",
            "GOOGLE_PLACES_API_KEY": "places-key",
            "GEOAPIFY_API_KEY": "geoapify-key",
            "GEMINI_API_KEY": "gemini-key",
        }
        with patch.dict(os.environ, {**environment, "GOOGLE_MAPS_ALLOW_LOCAL_SHARED_KEY": "0"}):
            self.assertIsNone(local.get("/api/map-config", headers=headers).json()["browser_key"])

        with patch.dict(os.environ, {**environment, "GOOGLE_MAPS_ALLOW_LOCAL_SHARED_KEY": "1"}):
            response = local.get("/api/map-config", headers=headers)
            self.assertEqual(response.json(), {"browser_key": "places-key"})
            self.assertEqual(response.headers["cache-control"], "no-store")

            for client, request_headers in (
                (external, headers),
                (public_host, {**headers, "referer": "https://guide.example.com/"}),
                (local, {"referer": local_origin + "/"}),
                (local, {**headers, "sec-fetch-site": "cross-site"}),
                (local, {**headers, "referer": "http://localhost:8001/"}),
                (local, {**headers, "x-forwarded-for": "192.0.2.5"}),
            ):
                with self.subTest(client=client.base_url, headers=request_headers):
                    self.assertIsNone(client.get("/api/map-config", headers=request_headers).json()["browser_key"])

            for server_key in ("gemini-key", "geoapify-key"):
                with patch.dict(os.environ, {"GOOGLE_MAPS_BROWSER_KEY": server_key}):
                    self.assertIsNone(local.get("/api/map-config", headers=headers).json()["browser_key"])

    def test_visit_tip_sends_the_selected_visit_to_gemini(self):
        generate = self.mock("gemini.generate_text", return_value=" Şemsiye alın. ")
        payload = {
            "category": "visit",
            "visit_at": "2026-12-02T12:00:00",
            "walking_minutes": 9.5,
            "temperature_celsius": 7,
            "precipitation_probability": 70,
        }
        response = self.client.post("/api/visit-tip", json=payload)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"tip": "Şemsiye alın."})
        generate.assert_called_once()
        prompt, = generate.call_args.args
        self.assertEqual(json.loads(prompt.split("Ziyaret verileri: ", 1)[1]), payload)

    def test_visit_tip_supports_english_and_place_context(self):
        generate = self.mock("gemini.generate_text", return_value="Wear comfortable shoes.")
        payload = {
            "category": "visit",
            "visit_at": "2026-12-02T12:00:00",
            "place_name": "Anıtkabir",
            "place_type": "Monument",
            "wind_speed_kmh": 18.2,
            "weather_description": "Partly cloudy",
            "lang": "en",
        }
        response = self.client.post("/api/visit-tip", json=payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"tip": "Wear comfortable shoes."})
        prompt, = generate.call_args.args
        self.assertEqual(generate.call_args.kwargs, {"language": "en"})
        sent = json.loads(prompt.split("Visit data: ", 1)[1])
        self.assertEqual(sent["place_name"], "Anıtkabir")
        self.assertNotIn("lang", sent)

    def test_visit_tip_validates_input_before_calling_gemini(self):
        generate = self.mock("gemini.generate_text")
        payload = {"category": "eat", "visit_at": "2026-12-02T12:00"}
        for invalid in (
            {"category": "unknown"},
            {"visit_at": "2026-12-02T12:00Z"},
            {"walking_minutes": -1},
            {"precipitation_probability": 101},
        ):
            with self.subTest(invalid=invalid):
                response = self.client.post("/api/visit-tip", json={**payload, **invalid})
                self.assertEqual(response.status_code, 422)
        generate.assert_not_called()

    def test_nearby_visit_types_exclude_unsupported_monastery_and_shrine(self):
        from backend.api import NEARBY_TYPES
        self.assertNotIn("monastery", NEARBY_TYPES["visit"])
        self.assertNotIn("shrine", NEARBY_TYPES["visit"])

    def test_resolve_place_endpoint_returns_inferred_category(self):
        fish_place = {
            **PLACE,
            "place_id": "fish-1",
            "name": "Balıkçı Sabahattin",
            "type": "Deniz Ürünleri Restoranı",
            "types": ["seafood_restaurant", "restaurant"],
            "distance_meters": 240,
        }
        resolve = self.mock("google_places.resolve_place", return_value=fish_place)
        response = self.client.get(
            "/api/places/resolve",
            params={"q": "Balıkçı Sabahattin Sultanahmet", **ORIGIN, "lang": "tr"},
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["place_id"], "fish-1")
        self.assertEqual(body["category"], "eat")
        resolve.assert_called_once_with("Balıkçı Sabahattin Sultanahmet", origin=SULTANAHMET, language="tr")

    def test_resolve_place_returns_404_when_missing(self):
        self.mock("google_places.resolve_place", return_value=None)
        response = self.client.get("/api/places/resolve", params={"q": "Olmayan Yer"})
        self.assertEqual(response.status_code, 404)

    def test_chat_endpoint_returns_parsed_reply_and_recommendations(self):
        gemini_json = json.dumps({
            "reply": "Sultanahmet'te Balıkçı Sabahattin harika bir seçim!",
            "recommendations": [{
                "place_id": None,
                "name": "Balıkçı Sabahattin",
                "search_query": "Balıkçı Sabahattin Sultanahmet İstanbul",
                "category": "eat",
                "reason": "Tarihi ahşap konakta taze deniz ürünleri",
            }],
        }, ensure_ascii=False)
        chat_mock = self.mock("gemini.generate_chat", return_value=gemini_json)
        response = self.client.post("/api/chat", json={
            "messages": [{"role": "user", "text": "Sultanahmet'te balıkçı öner"}],
            "lang": "tr",
            "visited_places": ["Eski Restoran"],
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("Balıkçı Sabahattin", data["reply"])
        self.assertEqual(len(data["recommendations"]), 1)
        self.assertEqual(data["recommendations"][0]["category"], "eat")
        chat_mock.assert_called_once()
        self.assertIn("Eski Restoran", chat_mock.call_args.kwargs["system_instruction"])

    def test_chat_uses_destination_instead_of_interface_language(self):
        chat = self.mock("gemini.generate_chat", return_value="ok")
        for lang in ("en", "tr"):
            body = {"messages": [{"role": "user", "text": "London?"}], "lang": lang}
            for scope in ("global", "country"):
                with patch.dict(os.environ, {"SEARCH_SCOPE": scope, "DEFAULT_COUNTRY": "GB"}):
                    self.assertEqual(self.client.post("/api/chat", json=body).status_code, 200)
                    prompt = chat.call_args.kwargs["system_instruction"]
                    self.assertNotIn("Türkiye", prompt)
                    self.assertEqual("GB" in prompt, scope == "country")

    def test_chat_endpoint_falls_back_gracefully_on_plain_text(self):
        self.mock("gemini.generate_chat", return_value="Merhaba, nasıl yardımcı olabilirim?")
        response = self.client.post("/api/chat", json={
            "messages": [{"role": "user", "text": "Selam"}],
            "lang": "tr",
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "reply": "Merhaba, nasıl yardımcı olabilirim?",
            "recommendations": [],
        })

    def test_itinerary_route_endpoint_returns_multi_stop_legs(self):
        expected = {
            "total_distance_meters": 1350,
            "total_duration_minutes": 17.0,
            "legs": [
                {"distance_meters": 620, "duration_minutes": 8.0},
                {"distance_meters": 730, "duration_minutes": 9.0},
            ],
        }
        multi = self.mock("geoapify.get_multi_stop_walking_route", return_value=expected)
        waypoints = [
            SULTANAHMET,
            {"latitude": 41.0086, "longitude": 28.9802},
            {"latitude": 41.0117, "longitude": 28.9813},
        ]
        response = self.client.post("/api/itinerary-route", json={"waypoints": waypoints})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), expected)
        multi.assert_called_once_with(waypoints, mode="walk")

    def test_itinerary_route_validates_waypoint_count(self):
        multi = self.mock("geoapify.get_multi_stop_walking_route")
        self.assertEqual(
            self.client.post("/api/itinerary-route", json={"waypoints": [SULTANAHMET]}).status_code,
            422,
        )
        multi.assert_not_called()
