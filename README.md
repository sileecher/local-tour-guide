# Location-Based AI-Powered Personal Tour Guide

*Local Tour Guide* is a web app that helps you choose a nearby place anywhere in the world for a specific day and hour. Group 7 built it as the final project for **SENG 461 – Web Programming with Python and Git**.

## Purpose

Choosing where to go often means checking a map, opening hours, weather forecasts and reviews separately. Local Tour Guide brings them together on one page. Enter where you are, what you want to do and when you plan to go. The app shows nearby places, travel times, the forecast for your chosen hour and AI-powered suggestions.

## Scope

- Find places to eat, shop or visit within a search radius of 1–10 km around your starting point.
- Set your starting point using your browser’s location, a map pin or a typed area name.
- Choose a day and hour within the next 7 days. The app excludes places known to be closed at that time.
- View ratings, reviews, photos, opening hours, contact details and the hourly forecast.
- Get walking, cycling or driving directions for a single destination or a route with several stops.
- Ask Gemini for a visit tip or chat with it to find a place.
- Use the app in Turkish or English on desktop or mobile.

The app has no user accounts or database. Saved places and chat history stay in your browser.

## How to use

1. Follow the instructions in [Run locally](#run-locally) and open the app in your browser.
2. Set your starting point, choose **Eat**, **Shop** or **Visit**, and pick a day and hour.
3. Click **Search**, then select a place from the list or the map to see its details.
4. Open directions, add the place to your mini route or click **Ask Gemini Guide** for suggestions.

## Technologies

| Part | Technologies |
| --- | --- |
| Backend | Python, FastAPI, Pydantic |
| Frontend | HTML, CSS, JavaScript, Bootstrap 5, Leaflet |
| External services | Google Places, Google Maps, Geoapify, Open-Meteo, Gemini |
| Tests | Python `unittest` |

## Project structure

```text
backend/         FastAPI app and one module per external service
backend/tests/   API and integration tests
frontend/        Web page, styles and JavaScript
```

## Team – Group 7

- Rüveyda Ersan
- Eda Orhan
- Mustafa Gökay Tanır

Explore the project’s development history through its [commits](https://github.com/sileecher/local-tour-guide/commits/main), [pull requests](https://github.com/sileecher/local-tour-guide/pulls?q=is%3Apr) and [issues](https://github.com/sileecher/local-tour-guide/issues?q=is%3Aissue).

## Run locally

Copy .env.example to .env and set GOOGLE_PLACES_API_KEY and GEOAPIFY_API_KEY. Weather data comes from Open-Meteo and requires no key.

```bash
python -m pip install -r requirements.txt
python -m uvicorn backend.api:app --reload
```

`.env` is loaded automatically on startup (you can still pass `--env-file .env` or export environment variables directly).

Open [the tour guide](http://localhost:8000/) or [the interactive API docs](http://localhost:8000/docs). FastAPI serves both the page and the API. Browser location requires localhost or HTTPS.

### Search area and local time

Worldwide search is enabled by default. Existing API keys work without additional configuration. These optional `.env` settings show the defaults.

```dotenv
SEARCH_SCOPE=global
DEFAULT_COUNTRY=TR
TIMEZONE=auto
```

Set `SEARCH_SCOPE=country` to restrict address and place searches to `DEFAULT_COUNTRY`, a two-letter country code such as `TR` or `FR`. The interface language is independent of the country. Restart the server after changing these settings.

Keep `TIMEZONE=auto` for worldwide searches. The date picker follows the selected location and uses the browser clock until it has a location. Visit times and forecasts use local time at the destination. For a deployment serving a single time zone, you can specify an IANA name such as `Europe/Istanbul`. Shared links preserve the local date, hour and time zone.

### Interactive map location picker

Enable [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/get-api-key) in Google Cloud and set `GOOGLE_MAPS_BROWSER_KEY` in .env to a separate browser key. Restrict the key to Maps JavaScript API and the website origins that will serve the app, such as `http://localhost:8000/*` for local development.

For a local demo, you can set `GOOGLE_MAPS_BROWSER_KEY` to the same key as `GOOGLE_PLACES_API_KEY` if it has access to both APIs. Set `GOOGLE_MAPS_ALLOW_LOCAL_SHARED_KEY=1` in .env and open the app at `http://localhost:8000`. This exposes the shared key to the local browser session. Use a dedicated browser key on a public deployment.

**Pick on map** lets you click or drag a pin to choose a starting location. If the Google Maps JavaScript API key is missing or fails authentication, the dialog automatically falls back to an interactive OpenStreetMap (Leaflet) map. You can also paste decimal coordinates or a Google Maps link directly into the dialog.

### Gemini visit tips & interactive chat

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in .env (optionally set `GEMINI_FALLBACK_MODEL` for automatic fallback when the primary model is overloaded). Open a place and click **Get a Gemini tip** for a short suggestion in the active UI language (`EN` or `TR`), or open **Ask Gemini Guide** to chat one-on-one and select your chosen venue directly on screen with walking directions.

### Session-based visited places, favorites & mini route

- Click **Mark as visited** on any place to hide it from search results for the rest of the browser session (`sessionStorage`).
- Click **Save** to bookmark places in `localStorage`, and use **Share** to copy a URL that preserves the current location, category, day, hour, search radius, sort order, travel mode, search query and selected place.
- Click **Add to route** on 2+ places to build a multi-stop itinerary (`POST /api/itinerary-route`) with per-leg durations, reordering, total travel time and a multi-stop Google Maps link.
- Pick a day in the next 7 days (local time) and an hour to check opening hours and the forecast at that time.
- Choose a search radius (1–10 km), sort by **Closest** or **Top rated**, and travel by **Walk**, **Bike** or **Drive**. The travel mode changes route times, the itinerary and the Google Maps directions link.
- Gemini chat history is stored in `sessionStorage` so it persists across page reloads during the session.

## Backend API

The endpoints return JSON. Place, location, route, forecast and map configuration use `GET`. Gemini tips use `POST`.

| Status | Meaning |
| --- | --- |
| `404` | No location or route was found. |
| `422` | A parameter is missing or invalid. |
| `502` | An external service failed or its API key is missing. |

Errors look like this:

```json
{ "detail": "Konum bulunamadı." }
```

#### `GET /api/location`

Finds coordinates and, when available, the IANA time zone. Include the city and country to disambiguate place names. Optionally pass `lang` (`tr` or `en`).

Request

```
GET /api/location?q=Sultanahmet%2C%20%C4%B0stanbul
```

Response

```json
{ "latitude": 41.0055, "longitude": 28.9768, "timezone": "Europe/Istanbul" }
```

#### `GET /api/reverse-location`

Returns a district/city label and the local time zone when available. Optionally pass `lang` (`tr` or `en`).

Request

```
GET /api/reverse-location?lat=39.9208&lon=32.8541&lang=en
```

Response

```json
{ "label": "Kızılay, Ankara", "timezone": "Europe/Istanbul" }
```

#### `GET /api/places`

Searches within `radius_meters` (500–10000, default 6000) of the given coordinates and sorts by straight-line distance, closest first. Pass `sort=rating` to sort by rating instead, highest first; unrated places come last and equal ratings are ordered by distance. Google returns at most 20 places per search, so rating sorts those places. The required parameters are lat and lon, plus q, category or both. Pass q (a place name or text) to use Google Text Search. Without q, category (eat, shop or visit) uses Google Nearby Search for the place types in that category, such as cafés, bookstores and museums. Optionally pass at (ISO 8601 date and time at the destination, without an offset). When at is provided, places whose regular hours indicate they are closed are excluded. Places with unknown hours have open_at set to null.

Request

```
GET /api/places?lat=41.0055&lon=28.9768&category=visit&at=2026-12-02T12:00&radius_meters=2000&sort=rating
```

To search by name instead, add q:

```
GET /api/places?q=Arkeoloji%20M%C3%BCzesi&lat=41.0055&lon=28.9768&category=visit
```

Response

```json
[
  {
    "place_id": "ChIJ...",
    "name": "İstanbul Arkeoloji Müzeleri",
    "address": "Cankurtaran, Fatih/İstanbul",
    "location": { "latitude": 41.0117, "longitude": 28.9813 },
    "distance_meters": 786,
    "type": "Müze",
    "rating": 4.6,
    "timezone": "Europe/Istanbul",
    "open_at": true
  }
]
```

#### `GET /api/places/{place_id}`

Returns details about a selected place. Use a `place_id` from `/api/places`. For a saved or shared place, pass `at` in the local time of the selected place to include a `place` summary with the opening status. Provide `lat` and `lon` together to calculate its distance from the current starting point. Without a starting point, the distance is null.

Request

```
GET /api/places/ChIJ...
```

Response

```json
{
  "rating": 4.7,
  "user_rating_count": 42,
  "opening_hours": { "weekdayDescriptions": ["Pazartesi: 09:00–17:00"] },
  "reviews": [{ "rating": 5, "text": { "text": "Çok güzel", "languageCode": "tr" } }]
}
```

#### `GET /api/route`

Returns a route between two places. Optionally pass `mode` (`walk`, `bicycle` or `drive`, default `walk`). `POST /api/itinerary-route` accepts the same `mode` field in its JSON body.

Request

```
GET /api/route?origin_lat=41.0055&origin_lon=28.9768&destination_lat=41.0092&destination_lon=28.9749&mode=bicycle
```

Response

```json
{ "distance_meters": 620, "duration_minutes": 7.5 }
```

#### `GET /api/weather`

Returns the hourly weather forecast in local time at the requested coordinates.

Request

```
GET /api/weather?lat=41.0055&lon=28.9768
```

Response

```json
[
  {
    "time": "2026-12-02T12:00",
    "temperature_celsius": 12.5,
    "precipitation_probability": 20,
    "weather_code": 2,
    "wind_speed_kmh": 8.4,
    "is_day": 1
  }
]
```

#### `GET /api/map-link`

Expands the code from a `maps.app.goo.gl` short link for the location picker. For example, `GET /api/map-link?code=SHORT_CODE` returns `{"url":"https://www.google.com/maps/@39.9208,32.8541,15z"}` when Google supplies a Maps redirect.

#### `GET /api/map-config`

Returns the browser key for the embedded map.

```http
GET /api/map-config
```

```json
{ "browser_key": null }
```

#### `POST /api/visit-tip`

Returns a short tip for the selected visit. Walking duration and weather can be omitted when unavailable. Send `visit_at` in the local time of the selected place without an offset.

```http
POST /api/visit-tip
Content-Type: application/json

{
  "category": "visit",
  "visit_at": "2026-12-02T12:00",
  "walking_minutes": 9.5,
  "temperature_celsius": 7,
  "precipitation_probability": 70
}
```

```json
{ "tip": "Yürüyüşe çıkarken şemsiye almayı düşünün." }
```

### Tests

```bash
python -m unittest backend.tests.test_integrations backend.tests.test_api
```
