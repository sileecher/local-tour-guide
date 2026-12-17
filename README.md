# local-tour-guide

## Run locally

Copy .env.example to .env and set GOOGLE_PLACES_API_KEY and GEOAPIFY_API_KEY. Weather data comes from Open-Meteo and requires no key.

```bash
python -m pip install -r requirements.txt
python -m uvicorn backend.api:app --reload
```

`.env` is loaded automatically on startup (you can still pass `--env-file .env` or export environment variables directly).

Open [the tour guide](http://localhost:8000/) or [the interactive API docs](http://localhost:8000/docs). FastAPI serves both the page and the API. Browser location requires localhost or HTTPS.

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
- Pick a day in the next 7 days (Türkiye time) and an hour to check opening hours and the forecast at that time.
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

Finds the coordinates of a location in Türkiye.

Request

```
GET /api/location?q=Sultanahmet%2C%20%C4%B0stanbul
```

Response

```json
{ "latitude": 41.0055, "longitude": 28.9768 }
```

#### `GET /api/reverse-location`

Returns a short readable label (district/city) for a coordinate pair. Optionally pass `lang` (`tr` or `en`).

Request

```
GET /api/reverse-location?lat=39.9208&lon=32.8541&lang=en
```

Response

```json
{ "label": "Kızılay, Ankara" }
```

#### `GET /api/places`

Searches within `radius_meters` (500–10000, default 6000) of the given coordinates in Türkiye and sorts by straight-line distance, closest first. Pass `sort=rating` to sort by rating instead, highest first; unrated places come last and equal ratings are ordered by distance. Google returns at most 20 places per search, so rating sorts those places. The required parameters are lat and lon, plus q, category or both. Pass q (a place name or text) to use Google Text Search. Without q, category (eat, shop or visit) uses Google Nearby Search for the place types in that category, such as cafés, bookstores and museums. Optionally pass at (ISO 8601 date and time in Europe/Istanbul, without an offset). When at is provided, places whose regular hours indicate they are closed are excluded. Places with unknown hours have open_at set to null.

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
    "open_at": true
  }
]
```

#### `GET /api/places/{place_id}`

Returns details about a selected place. Use a `place_id` from `/api/places`. For a saved or shared place, pass `at` in Türkiye local time to include a `place` summary with the opening status. Provide `lat` and `lon` together to calculate its distance from the current starting point. Without a starting point, the distance is null.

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

Returns the hourly weather forecast in Istanbul time.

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

Returns a short tip for the selected visit. Walking duration and weather can be omitted when unavailable. Send `visit_at` in Türkiye time without an offset.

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
