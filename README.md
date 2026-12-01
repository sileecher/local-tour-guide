# local-tour-guide

## Run locally

Copy .env.example to .env and set GOOGLE_PLACES_API_KEY and GEOAPIFY_API_KEY. Weather data comes from Open-Meteo and requires no key.

```bash
python -m pip install -r requirements.txt
python -m uvicorn backend.api:app --env-file .env --reload
```

Open [the tour guide](http://localhost:8000/) or [the interactive API docs](http://localhost:8000/docs). FastAPI serves both the page and the API. Browser location requires localhost or HTTPS.

## Backend API

All endpoints use `GET` and return JSON.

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

Finds the coordinates of a location.

Request

```
GET /api/location?q=Sultanahmet%2C%20%C4%B0stanbul
```

Response

```json
{ "latitude": 41.0055, "longitude": 28.9768 }
```

#### `GET /api/places`

Searches within 6 km of the given coordinates in Türkiye and sorts by straight-line distance. The required parameters are q, lat and lon. Optionally pass category (eat, shop or visit) and at (ISO 8601 date and time in Europe/Istanbul, without an offset). When at is provided, places whose regular hours indicate they are closed are excluded. Places with unknown hours have open_at set to null.

Request

```
GET /api/places?q=museum&lat=41.0055&lon=28.9768&category=visit&at=2026-12-02T12:00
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

Returns details about a selected place. Use a `place_id` from `/api/places`.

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

Returns a walking route between two places.

Request

```
GET /api/route?origin_lat=41.0055&origin_lon=28.9768&destination_lat=41.0092&destination_lon=28.9749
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

### Tests

```bash
python -m unittest backend.tests.test_integrations backend.tests.test_api
```
