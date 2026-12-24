import json
import os
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from backend import gemini, geoapify, google_places, open_meteo
from backend._http import APIError

FAKE_ENV = {
    "GOOGLE_PLACES_API_KEY": "test-places-key",
    "GEOAPIFY_API_KEY": "test-geoapify-key",
    "GEMINI_API_KEY": "test-gemini-key",
    "GEMINI_MODEL": "test-gemini-model",
}
SULTANAHMET = {"latitude": 41.0055, "longitude": 28.9768}


class IntegrationTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ, FAKE_ENV, clear=True)
        environment.start()
        self.addCleanup(environment.stop)
        transport = patch("backend._http.HTTPSConnection", autospec=True)
        self.connect = transport.start()
        self.addCleanup(transport.stop)
        self.connection = self.connect.return_value
        self.response = self.connection.getresponse.return_value.__enter__.return_value

    def respond(self, data, status=200):
        self.response.status = status
        self.response.read.return_value = json.dumps(data).encode("utf-8")

    def test_invalid_country_setting_does_not_silently_enable_global_search(self):
        with patch.dict(os.environ, {"SEARCH_SCOPE": "country", "DEFAULT_COUNTRY": "XYZ"}):
            with self.assertRaises(ValueError):
                geoapify.geocode_location("Paris")
        self.connect.assert_not_called()

    def test_global_search_and_chat_keep_foreign_places_without_country_suffix(self):
        point = {"latitude": 35.66, "longitude": 139.7}
        place = {
            "id": "tokyo", "displayName": {"text": "Tokyo Cafe"}, "location": point,
            "addressComponents": [{"types": ["country"], "shortText": "JP"}],
            "timeZone": {"id": "Asia/Tokyo"},
        }
        self.respond({"places": [place]})
        self.assertEqual(google_places.search_places("Tokyo Cafe")[0]["place_id"], "tokyo")
        body = json.loads(self.connection.request.call_args.kwargs["body"])
        self.assertEqual(body, {"textQuery": "Tokyo Cafe", "languageCode": "tr"})
        self.assertEqual(google_places.search_nearby(point, ["cafe"])[0]["timezone"], "Asia/Tokyo")
        resolved = google_places.resolve_place("Tokyo Cafe", origin=point)
        self.assertEqual(resolved["timezone"], "Asia/Tokyo")
        body = json.loads(self.connection.request.call_args.kwargs["body"])
        self.assertEqual(body["textQuery"], "Tokyo Cafe")
        self.assertNotIn("regionCode", body)

    def test_configurable_country_filters_text_nearby_and_chat(self):
        point = {"latitude": 48.85, "longitude": 2.35}
        self.respond({"places": [
            {"id": code, "displayName": {"text": code}, "location": point,
             "addressComponents": [{"types": ["country"], "shortText": code}]}
            for code in ("TR", "FR")
        ]})
        with patch.dict(os.environ, {"SEARCH_SCOPE": "country", "DEFAULT_COUNTRY": "fr"}):
            self.assertEqual([p["place_id"] for p in google_places.search_places("cafe", origin=point)], ["FR"])
            self.assertEqual([p["place_id"] for p in google_places.search_nearby(point, ["cafe"])], ["FR"])
            self.assertEqual(google_places.resolve_place("cafe")["place_id"], "FR")

    @patch.dict(os.environ, {"SEARCH_SCOPE": "country"})
    def test_search_places_returns_only_turkish_results(self):
        place = {
            "id": "place-123",
            "displayName": {"text": "Sultanahmet Camii"},
            "formattedAddress": "Sultanahmet, Fatih/İstanbul",
            "location": SULTANAHMET,
            "addressComponents": [{"types": ["country"], "shortText": "TR"}],
        }
        foreign_place = {
            **place, "addressComponents": [{"types": ["country"], "shortText": "GR"}],
        }
        self.respond({"places": [place, foreign_place]})

        self.assertEqual(google_places.search_places("İstanbul camileri"), [{
            "place_id": "place-123", "name": "Sultanahmet Camii",
            "address": "Sultanahmet, Fatih/İstanbul", "location": SULTANAHMET,
        }])
        self.connect.assert_called_once_with("places.googleapis.com", timeout=10)
        args, kwargs = self.connection.request.call_args
        self.assertEqual(args, ("POST", "/v1/places:searchText"))
        self.assertEqual(json.loads(kwargs["body"]), {
            "textQuery": "İstanbul camileri, Türkiye", "regionCode": "TR", "languageCode": "tr",
        })
        self.assertEqual(kwargs["headers"]["X-Goog-FieldMask"],
                         "places.id,places.displayName.text,places.formattedAddress,"
                         "places.location,places.addressComponents")

    def test_search_places_without_results_returns_empty_list(self):
        self.respond({})
        self.assertEqual(google_places.search_places("Eşleşmeyen mekân"), [])

    def test_nearby_search_restricts_the_provider_and_sorts_by_distance(self):
        place = {
            "displayName": {"text": "Museum"},
            "addressComponents": [{"types": ["country"], "shortText": "TR"}],
        }
        self.respond({"places": [
            {**place, "id": "farther", "location": {"latitude": 41.0255, "longitude": 28.9768}},
            {**place, "id": "distant", "location": {"latitude": 39.9208, "longitude": 32.8541}},
            {**place, "id": "nearest", "location": {"latitude": 41.0065, "longitude": 28.9768}},
        ]})

        results = google_places.search_places("museum", origin=SULTANAHMET)
        self.assertEqual(
            [(place["place_id"], place["distance_meters"]) for place in results],
            [("nearest", 111), ("farther", 2224)],
        )
        body = json.loads(self.connection.request.call_args.kwargs["body"])
        self.assertEqual(body["textQuery"], "museum")
        self.assertEqual(body["rankPreference"], "DISTANCE")
        rectangle = body["locationRestriction"]["rectangle"]
        for coordinate, value in SULTANAHMET.items():
            self.assertLess(rectangle["low"][coordinate], value)
            self.assertGreater(rectangle["high"][coordinate], value)

    @patch.dict(os.environ, {"SEARCH_SCOPE": "country"})
    def test_search_nearby_uses_place_types_around_the_origin(self):
        place = {
            "displayName": {"text": "Kafe"},
            "addressComponents": [{"types": ["country"], "shortText": "TR"}],
        }
        self.respond({"places": [
            {**place, "id": "farther", "location": {"latitude": 41.0255, "longitude": 28.9768}},
            {**place, "id": "nearest", "location": {"latitude": 41.0065, "longitude": 28.9768}},
            {
                **place, "id": "abroad", "location": {"latitude": 41.0060, "longitude": 28.9768},
                "addressComponents": [{"types": ["country"], "shortText": "GR"}],
            },
        ]})

        results = google_places.search_nearby(SULTANAHMET, ["cafe", "book_store"], language="en")
        self.assertEqual(
            [(place["place_id"], place["distance_meters"]) for place in results],
            [("nearest", 111), ("farther", 2224)],
        )
        self.connect.assert_called_once_with("places.googleapis.com", timeout=10)
        args, kwargs = self.connection.request.call_args
        self.assertEqual(args, ("POST", "/v1/places:searchNearby"))
        self.assertEqual(json.loads(kwargs["body"]), {
            "includedTypes": ["cafe", "book_store"],
            "maxResultCount": 20,
            "rankPreference": "DISTANCE",
            "locationRestriction": {"circle": {"center": SULTANAHMET, "radius": 6000}},
            "languageCode": "en",
            "regionCode": "TR",
        })
        self.assertIn("places.regularOpeningHours.periods", kwargs["headers"]["X-Goog-FieldMask"])

    def test_search_radius_limits_the_request_and_the_results(self):
        place = {
            "displayName": {"text": "Kafe"},
            "addressComponents": [{"types": ["country"], "shortText": "TR"}],
        }
        self.respond({"places": [
            {**place, "id": "inside", "location": {"latitude": 41.0135, "longitude": 28.9768}},
            {**place, "id": "outside", "location": {"latitude": 41.0155, "longitude": 28.9768}},
        ]})

        nearby = google_places.search_nearby(SULTANAHMET, ["cafe"], radius_meters=1000)
        self.assertEqual([(p["place_id"], p["distance_meters"]) for p in nearby], [("inside", 890)])
        body = json.loads(self.connection.request.call_args.kwargs["body"])
        self.assertEqual(body["locationRestriction"]["circle"]["radius"], 1000)

        text = google_places.search_places("kafe", origin=SULTANAHMET, radius_meters=1000)
        self.assertEqual([p["place_id"] for p in text], ["inside"])
        body = json.loads(self.connection.request.call_args.kwargs["body"])
        rectangle = body["locationRestriction"]["rectangle"]
        # 1 km is about 0.009 degrees of latitude.
        self.assertAlmostEqual(rectangle["high"]["latitude"] - SULTANAHMET["latitude"], 0.009, places=3)
        self.assertAlmostEqual(SULTANAHMET["latitude"] - rectangle["low"]["latitude"], 0.009, places=3)

    def test_place_details_preserve_opening_hours_and_reviews(self):
        hours = {"weekdayDescriptions": ["Pazartesi: 09:00–17:00"]}
        reviews = [{"rating": 5, "text": {"text": "Çok güzel", "languageCode": "tr"}}]
        self.respond({
            "rating": 4.7, "userRatingCount": 42, "regularOpeningHours": hours, "reviews": reviews,
        })

        self.assertEqual(google_places.get_place_details("place-123"), {
            "rating": 4.7, "user_rating_count": 42, "opening_hours": hours, "reviews": reviews,
            "price_level": None, "website": None, "phone": None, "photos": [],
        })
        args, kwargs = self.connection.request.call_args
        self.assertEqual(args, ("GET", "/v1/places/place-123?languageCode=tr"))
        self.assertEqual(kwargs["headers"]["X-Goog-FieldMask"],
                         "rating,userRatingCount,regularOpeningHours,reviews,"
                         "priceLevel,websiteUri,nationalPhoneNumber,photos")

    def test_place_without_rating_preserves_missing_values(self):
        self.respond({})
        self.assertEqual(google_places.get_place_details("place-123"), {
            "rating": None, "user_rating_count": None, "opening_hours": None, "reviews": [],
            "price_level": None, "website": None, "phone": None, "photos": [],
        })

    def test_place_details_return_price_contact_and_photos(self):
        self.respond({
            "priceLevel": "PRICE_LEVEL_MODERATE",
            "websiteUri": "https://example.com/menu",
            "nationalPhoneNumber": "0312 123 45 67",
            "photos": [{
                "name": "places/place-123/photos/AbC_-1",
                "widthPx": 4000,
                "heightPx": 3000,
                "authorAttributions": [{
                    "displayName": "Ayşe Y.",
                    "uri": "https://maps.google.com/contrib/123",
                    "photoUri": "https://lh3.googleusercontent.com/a",
                }],
            }],
        })
        details = google_places.get_place_details("place-123")
        self.assertEqual(details["price_level"], 2)
        self.assertEqual(details["website"], "https://example.com/menu")
        self.assertEqual(details["phone"], "0312 123 45 67")
        self.assertEqual(details["photos"], [{
            "name": "places/place-123/photos/AbC_-1",
            "width": 4000,
            "height": 3000,
            "attribution": {"name": "Ayşe Y.", "uri": "https://maps.google.com/contrib/123"},
        }])

    def test_price_levels_map_to_numbers(self):
        expected = {
            "PRICE_LEVEL_FREE": 0,
            "PRICE_LEVEL_INEXPENSIVE": 1,
            "PRICE_LEVEL_MODERATE": 2,
            "PRICE_LEVEL_EXPENSIVE": 3,
            "PRICE_LEVEL_VERY_EXPENSIVE": 4,
            "PRICE_LEVEL_UNSPECIFIED": None,
            "SOMETHING_NEW": None,
        }
        for level, number in expected.items():
            with self.subTest(level=level):
                self.respond({"priceLevel": level})
                self.assertEqual(google_places.get_place_details("place-123")["price_level"], number)

    def test_place_details_return_at_most_three_valid_photos(self):
        def photo(name):
            return {"name": name, "widthPx": 800, "heightPx": 600}

        self.respond({"photos": [
            photo("places/p/photos/ok1"),
            photo("places/p/photos/../../secret"),
            photo("not-a-photo-name"),
            {"widthPx": 1},
            "nonsense",
            photo("places/p/photos/ok2"),
            photo("places/p/photos/ok3"),
            photo("places/p/photos/ok4"),
        ]})
        photos = google_places.get_place_details("place-123")["photos"]
        self.assertEqual([item["name"] for item in photos], [
            "places/p/photos/ok1", "places/p/photos/ok2", "places/p/photos/ok3",
        ])
        self.assertIsNone(photos[0]["attribution"])

    def test_place_details_drop_unsafe_links(self):
        self.respond({
            "websiteUri": "javascript:alert(1)",
            "nationalPhoneNumber": 3121234567,
            "photos": [{
                "name": "places/p/photos/ok1",
                "authorAttributions": [{"displayName": "Author", "uri": "javascript:alert(1)"}],
            }],
        })
        details = google_places.get_place_details("place-123")
        self.assertIsNone(details["website"])
        self.assertIsNone(details["phone"])
        self.assertEqual(details["photos"][0]["attribution"], {"name": "Author", "uri": None})

    PHOTO = "places/place-123/photos/AbC_-1"

    def respond_photo(self, photo_uri, image=b"\xff\xd8\xff-image", content_type="image/jpeg"):
        """Önce Google'ın resim adresini, sonra resmin kendisini döndüren sahte cevaplar."""
        self.response.status = 200
        self.response.read.side_effect = [
            json.dumps({"name": f"{self.PHOTO}/media", "photoUri": photo_uri}).encode("utf-8"),
            image,
        ]
        self.response.getheader.return_value = content_type

    def test_place_photo_downloads_the_image_without_sending_the_api_key_to_the_cdn(self):
        self.respond_photo("https://lh3.googleusercontent.com/abc?w=800")
        content_type, body = google_places.get_place_photo(self.PHOTO, 800)
        self.assertEqual((content_type, body), ("image/jpeg", b"\xff\xd8\xff-image"))

        hosts = [call.args[0] for call in self.connect.call_args_list]
        self.assertEqual(hosts, ["places.googleapis.com", "lh3.googleusercontent.com"])
        first, second = self.connection.request.call_args_list
        self.assertEqual(first.args, (
            "GET", f"/v1/{self.PHOTO}/media?maxWidthPx=800&skipHttpRedirect=true",
        ))
        self.assertEqual(first.kwargs["headers"]["X-Goog-Api-Key"], "test-places-key")
        self.assertEqual(second.args, ("GET", "/abc?w=800"))
        self.assertNotIn("X-Goog-Api-Key", second.kwargs["headers"])

    def test_place_photo_refuses_addresses_outside_googleusercontent(self):
        unsafe = [
            "https://evil.example.com/a.jpg",
            "http://lh3.googleusercontent.com/a.jpg",
            "https://googleusercontent.com.evil.com/a.jpg",
            "https://lh3.googleusercontent.com@evil.com/a.jpg",
            "https://lh3.googleusercontent.com:8443/a.jpg",
            "file:///etc/passwd",
            "",
            None,
        ]
        for uri in unsafe:
            with self.subTest(uri=uri):
                self.connect.reset_mock()
                self.respond_photo(uri)
                with self.assertRaises(APIError):
                    google_places.get_place_photo(self.PHOTO, 800)
                # Yalnızca Google Places'e bağlanıldı, resim adresine hiç gidilmedi.
                self.assertEqual([call.args[0] for call in self.connect.call_args_list],
                                 ["places.googleapis.com"])

    def test_place_photo_refuses_oversized_and_non_image_files(self):
        self.respond_photo("https://lh3.googleusercontent.com/a", image=b"x" * (5_000_000 + 1))
        with self.assertRaises(APIError) as error:
            google_places.get_place_photo(self.PHOTO, 800)
        self.assertIn("boyut", str(error.exception))

        self.respond_photo("https://lh3.googleusercontent.com/a", content_type="text/html")
        with self.assertRaises(APIError):
            google_places.get_place_photo(self.PHOTO, 800)

    def test_place_photo_accepts_images_up_to_the_size_limit(self):
        self.respond_photo("https://lh3.googleusercontent.com/a", image=b"x" * 5_000_000,
                           content_type="image/webp; charset=binary")
        content_type, body = google_places.get_place_photo(self.PHOTO, 800)
        self.assertEqual((content_type, len(body)), ("image/webp", 5_000_000))

    def test_place_photo_rejects_invalid_name_or_width_before_any_request(self):
        for name, width in [
            ("places/p/photos/../../x", 800), ("places/p", 800), ("", 800),
            ("places/p/photos/ok\n", 800), (self.PHOTO, 99), (self.PHOTO, 1201),
        ]:
            with self.subTest(name=name, width=width):
                with self.assertRaises(ValueError):
                    google_places.get_place_photo(name, width)
        self.connect.assert_not_called()

    def test_place_photo_failure_does_not_leak_the_api_key(self):
        self.respond({"message": "Invalid key test-places-key"}, status=403)
        with self.assertRaises(APIError) as error:
            google_places.get_place_photo(self.PHOTO, 800)
        self.assertNotIn("test-places-key", str(error.exception))

    def test_global_lookup_includes_time_zone_and_no_country_filter(self):
        self.respond({"results": [{"lat": 48.85, "lon": 2.35, "timezone": {"name": "Europe/Paris"}}]})
        self.assertEqual(geoapify.geocode_location("Paris, France", language="en"), {
            "latitude": 48.85, "longitude": 2.35, "timezone": "Europe/Paris",
        })
        params = parse_qs(urlsplit(self.connection.request.call_args.args[1]).query)
        self.assertNotIn("filter", params)
        self.assertEqual(params["lang"], ["en"])
        self.assertEqual(geoapify.reverse_geocode(48.85, 2.35)["timezone"], "Europe/Paris")

    @patch.dict(os.environ, {"SEARCH_SCOPE": "country"})
    def test_geocoding_returns_coordinates(self):
        self.respond({"results": [{"lat": 41.0055, "lon": 28.9768}]})
        self.assertEqual(geoapify.geocode_location("Sultanahmet, İstanbul"), SULTANAHMET)
        method, url = self.connection.request.call_args.args
        self.assertEqual((method, urlsplit(url).path), ("GET", "/v1/geocode/search"))
        self.assertEqual(parse_qs(urlsplit(url).query), {
            "text": ["Sultanahmet, İstanbul"], "lang": ["tr"], "filter": ["countrycode:tr"],
            "limit": ["1"], "format": ["json"], "apiKey": ["test-geoapify-key"],
        })

    def test_reverse_geocoding_builds_readable_label(self):
        self.respond({"results": [{"suburb": "Kızılay", "city": "Ankara"}]})
        self.assertEqual(geoapify.reverse_geocode(39.9208, 32.8541, language="en"), {"label": "Kızılay, Ankara"})
        method, url = self.connection.request.call_args.args
        self.assertEqual((method, urlsplit(url).path), ("GET", "/v1/geocode/reverse"))
        self.assertEqual(parse_qs(urlsplit(url).query), {
            "lat": ["39.9208"], "lon": ["32.8541"], "lang": ["en"],
            "limit": ["1"], "format": ["json"], "apiKey": ["test-geoapify-key"],
        })

    def test_walking_route_converts_seconds_to_minutes(self):
        self.respond({"features": [{"properties": {"distance": 620, "time": 450}}]})
        destination = {"latitude": 41.0092, "longitude": 28.9749}
        self.assertEqual(geoapify.get_walking_route(SULTANAHMET, destination), {
            "distance_meters": 620, "duration_minutes": 7.5,
        })
        method, url = self.connection.request.call_args.args
        self.assertEqual((method, urlsplit(url).path), ("GET", "/v1/routing"))
        self.assertEqual(parse_qs(urlsplit(url).query), {
            "waypoints": ["41.0055,28.9768|41.0092,28.9749"],
            "mode": ["walk"], "units": ["metric"], "apiKey": ["test-geoapify-key"],
        })

    def test_routes_send_the_travel_mode_to_geoapify(self):
        self.respond({"features": [{"properties": {"distance": 1800, "time": 360}}]})
        destination = {"latitude": 41.0092, "longitude": 28.9749}
        for mode in ("bicycle", "drive"):
            with self.subTest(mode=mode):
                self.assertEqual(geoapify.get_walking_route(SULTANAHMET, destination, mode=mode), {
                    "distance_meters": 1800, "duration_minutes": 6.0,
                })
                url = self.connection.request.call_args.args[1]
                self.assertEqual(parse_qs(urlsplit(url).query)["mode"], [mode])

                geoapify.get_multi_stop_walking_route([SULTANAHMET, destination], mode=mode)
                url = self.connection.request.call_args.args[1]
                self.assertEqual(parse_qs(urlsplit(url).query)["mode"], [mode])

    def test_multi_stop_walking_route_returns_total_and_legs(self):
        self.respond({"features": [{"properties": {
            "distance": 1350,
            "time": 1020,
            "legs": [
                {"distance": 620, "time": 480},
                {"distance": 730, "time": 540},
            ],
        }}]})
        stops = [
            SULTANAHMET,
            {"latitude": 41.0086, "longitude": 28.9802},
            {"latitude": 41.0117, "longitude": 28.9813},
        ]
        result = geoapify.get_multi_stop_walking_route(stops)
        self.assertEqual(result, {
            "total_distance_meters": 1350,
            "total_duration_minutes": 17.0,
            "legs": [
                {"distance_meters": 620, "duration_minutes": 8.0},
                {"distance_meters": 730, "duration_minutes": 9.0},
            ],
        })
        method, url = self.connection.request.call_args.args
        self.assertEqual((method, urlsplit(url).path), ("GET", "/v1/routing"))
        self.assertEqual(parse_qs(urlsplit(url).query)["waypoints"], [
            "41.0055,28.9768|41.0086,28.9802|41.0117,28.9813"
        ])

    def test_walking_route_returns_geometry_in_latitude_longitude_order(self):
        self.respond({"features": [{
            "properties": {"distance": 620, "time": 450},
            "geometry": {"type": "LineString", "coordinates": [
                [28.9768, 41.0055], [28.9760, 41.0070], [28.9749, 41.0092],
            ]},
        }]})
        destination = {"latitude": 41.0092, "longitude": 28.9749}
        self.assertEqual(geoapify.get_walking_route(SULTANAHMET, destination), {
            "distance_meters": 620,
            "duration_minutes": 7.5,
            "geometry": [[41.0055, 28.9768], [41.0070, 28.9760], [41.0092, 28.9749]],
        })

    def test_multi_stop_route_joins_leg_lines_without_repeating_shared_points(self):
        self.respond({"features": [{
            "properties": {
                "distance": 1350, "time": 1020,
                "legs": [{"distance": 620, "time": 480}, {"distance": 730, "time": 540}],
            },
            "geometry": {"type": "MultiLineString", "coordinates": [
                [[28.9768, 41.0055], [28.9802, 41.0086]],
                [[28.9802, 41.0086], [28.9813, 41.0117]],
            ]},
        }]})
        stops = [
            SULTANAHMET,
            {"latitude": 41.0086, "longitude": 28.9802},
            {"latitude": 41.0117, "longitude": 28.9813},
        ]
        result = geoapify.get_multi_stop_walking_route(stops)
        self.assertEqual(result["geometry"], [
            [41.0055, 28.9768], [41.0086, 28.9802], [41.0117, 28.9813],
        ])
        self.assertEqual(result["total_distance_meters"], 1350)

    def test_route_geometry_is_left_out_when_missing_or_unusable(self):
        destination = {"latitude": 41.0092, "longitude": 28.9749}
        properties = {"distance": 620, "time": 450}
        unusable = [
            None,
            "not geometry",
            {"type": "Point", "coordinates": [28.9768, 41.0055]},
            {"type": "LineString", "coordinates": [[28.9768, 41.0055]]},
            {"type": "LineString", "coordinates": [["x", "y"], [28.9768]]},
        ]
        for geometry in unusable:
            with self.subTest(geometry=geometry):
                feature = {"properties": properties}
                if geometry is not None:
                    feature["geometry"] = geometry
                self.respond({"features": [feature]})
                self.assertEqual(geoapify.get_walking_route(SULTANAHMET, destination), {
                    "distance_meters": 620, "duration_minutes": 7.5,
                })

    def test_explicit_time_zone_applies_to_location_and_forecast(self):
        with patch.dict(os.environ, {"TIMEZONE": "Europe/Paris"}):
            self.respond({"results": [{"lat": 48.85, "lon": 2.35}]})
            self.assertEqual(geoapify.geocode_location("Paris")["timezone"], "Europe/Paris")
            self.respond({"hourly": {
                "time": [], "temperature_2m": [], "precipitation_probability": [],
                "weather_code": [], "wind_speed_10m": [], "is_day": [],
            }})
            self.assertEqual(open_meteo.get_hourly_forecast(48.85, 2.35), [])
            params = parse_qs(urlsplit(self.connection.request.call_args.args[1]).query)
            self.assertEqual(params["timezone"], ["Europe/Paris"])

    def test_forecast_uses_destination_time_without_api_key(self):
        self.respond({"hourly": {
            "time": ["2026-11-29T10:00", "2026-11-29T11:00"],
            "temperature_2m": [12.5, 13],
            "precipitation_probability": [20, 0],
            "weather_code": [3, 0],
            "wind_speed_10m": [6.5, 4.2],
            "is_day": [1, 1],
        }})
        with patch.dict(os.environ, {}, clear=True):
            rows = open_meteo.get_hourly_forecast(**SULTANAHMET)
        self.assertEqual(rows, [
            {
                "time": "2026-11-29T10:00", "temperature_celsius": 12.5, "precipitation_probability": 20,
                "weather_code": 3, "wind_speed_kmh": 6.5, "is_day": 1,
            },
            {
                "time": "2026-11-29T11:00", "temperature_celsius": 13, "precipitation_probability": 0,
                "weather_code": 0, "wind_speed_kmh": 4.2, "is_day": 1,
            },
        ])
        method, url = self.connection.request.call_args.args
        self.assertEqual((method, urlsplit(url).path), ("GET", "/v1/forecast"))
        self.assertEqual(parse_qs(urlsplit(url).query), {
            "latitude": ["41.0055"], "longitude": ["28.9768"], "timezone": ["auto"],
            "hourly": ["temperature_2m,precipitation_probability,weather_code,wind_speed_10m,is_day"],
            "temperature_unit": ["celsius"],
        })

    def test_gemini_uses_configured_model_and_turkish_instruction(self):
        self.respond({"candidates": [{"content": {"parts": [
            {"text": "İç düşünce", "thought": True}, {"text": "Merhaba"}, {"text": " İstanbul!"},
        ]}}]})
        self.assertEqual(gemini.generate_text("Şehri selamla."), "Merhaba İstanbul!")
        self.connect.assert_called_once_with("generativelanguage.googleapis.com", timeout=30)
        args, kwargs = self.connection.request.call_args
        self.assertEqual(args, ("POST", "/v1beta/models/test-gemini-model:generateContent"))
        self.assertEqual(kwargs["headers"]["x-goog-api-key"], "test-gemini-key")
        self.assertEqual(json.loads(kwargs["body"]), {
            "systemInstruction": {"parts": [{"text": "Yanıtını Türkçe ver."}]},
            "contents": [{"role": "user", "parts": [{"text": "Şehri selamla."}]}],
        })

    def test_gemini_and_places_support_english_language(self):
        self.respond({"candidates": [{"content": {"parts": [{"text": "Bring a jacket."}]}}]})
        self.assertEqual(gemini.generate_text("Give a tip.", language="en"), "Bring a jacket.")
        body = json.loads(self.connection.request.call_args.kwargs["body"])
        self.assertEqual(body["systemInstruction"], {"parts": [{"text": "Respond in English."}]})

        self.respond({})
        google_places.get_place_details("place-123", language="en")
        args = self.connection.request.call_args.args
        self.assertEqual(args, ("GET", "/v1/places/place-123?languageCode=en"))

    def test_gemini_chat_and_fallback_model_on_503(self):
        with patch.dict(os.environ, {"GEMINI_FALLBACK_MODEL": "backup-flash"}):
            self.response.status = 503
            first_error_then_ok = [503, 200]
            def fake_getresponse():
                status = first_error_then_ok.pop(0)
                self.response.status = status
                if status == 200:
                    self.response.read.return_value = json.dumps({
                        "candidates": [{"content": {"parts": [{"text": '{"reply":"Selam","recommendations":[]}'}]}}],
                    }).encode("utf-8")
                return self.connection.getresponse.return_value
            self.connection.getresponse.side_effect = fake_getresponse

            out = gemini.generate_chat(
                [{"role": "user", "text": "Merhaba"}],
                system_instruction="Rehber ol.",
                response_mime_type="application/json",
            )
            self.assertEqual(out, '{"reply":"Selam","recommendations":[]}')
            called_paths = [call.args[1] for call in self.connection.request.call_args_list]
            self.assertEqual(called_paths, [
                "/v1beta/models/test-gemini-model:generateContent",
                "/v1beta/models/backup-flash:generateContent",
            ])

    @patch.dict(os.environ, {"SEARCH_SCOPE": "country"})
    def test_resolve_place_returns_first_operational_turkish_place(self):
        self.respond({"places": [
            {
                "id": "closed-1",
                "displayName": {"text": "Eski Balıkçı"},
                "location": SULTANAHMET,
                "addressComponents": [{"types": ["country"], "shortText": "TR"}],
                "businessStatus": "CLOSED_PERMANENTLY",
            },
            {
                "id": "fish-1",
                "displayName": {"text": "Balıkçı Sabahattin"},
                "formattedAddress": "Cankurtaran, Fatih/İstanbul",
                "location": {"latitude": 41.0048, "longitude": 28.9794},
                "addressComponents": [{"types": ["country"], "shortText": "TR"}],
                "types": ["seafood_restaurant", "restaurant"],
                "primaryTypeDisplayName": {"text": "Deniz Ürünleri Restoranı"},
                "rating": 4.5,
                "businessStatus": "OPERATIONAL",
            },
        ]})
        place = google_places.resolve_place("Balıkçı Sabahattin", origin=SULTANAHMET, language="tr")
        self.assertEqual(place["place_id"], "fish-1")
        self.assertEqual(place["name"], "Balıkçı Sabahattin")
        self.assertIsInstance(place["distance_meters"], int)

    def test_config_is_required_only_when_calling_the_provider(self):
        for function, argument, variable in (
            (google_places.search_places, "müze", "GOOGLE_PLACES_API_KEY"),
            (geoapify.geocode_location, "İstanbul", "GEOAPIFY_API_KEY"),
            (gemini.generate_text, "Merhaba", "GEMINI_API_KEY"),
            (gemini.generate_text, "Merhaba", "GEMINI_MODEL"),
        ):
            with self.subTest(variable=variable), patch.dict(os.environ, {variable: " "}):
                with self.assertRaisesRegex(APIError, variable):
                    function(argument)
        self.connect.assert_not_called()

    def test_provider_error_keeps_status_and_hides_response_body(self):
        self.respond({"message": "Invalid key test-geoapify-key"}, status=401)
        with self.assertRaisesRegex(APIError, r"Geoapify .*HTTP 401") as error:
            geoapify.geocode_location("Sultanahmet, İstanbul")
        self.assertNotIn("test-geoapify-key", str(error.exception))
        self.response.read.assert_not_called()
        self.connection.close.assert_called_once()

    def test_timeout_is_reported_without_upstream_details(self):
        self.connection.request.side_effect = TimeoutError("test-places-key")
        with self.assertRaisesRegex(APIError, "Google Places .*zaman aşımına") as error:
            google_places.search_places("müze")
        self.assertNotIn("test-places-key", str(error.exception))
        self.assertTrue(error.exception.__suppress_context__)
        self.connection.close.assert_called_once()
