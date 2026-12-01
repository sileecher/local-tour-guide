# local-tour-guide

## Backend API

The backend serves tour data to the frontend over HTTP.

### Run

```bash
pip install -r requirements.txt
uvicorn backend.api:app --reload
```

The API runs at `http://localhost:8000`. Interactive docs are at `http://localhost:8000/docs`.

Set the keys from `.env.example` as environment variables before starting the server.
`/api/weather` does not need a key.

### Endpoints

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

Request:

```
GET /api/location?q=Sultanahmet, İstanbul
```

Response:

```json
{ "latitude": 41.0055, "longitude": 28.9768 }
```

#### `GET /api/places`

Searches for places that match the text.

Request:

```
GET /api/places?q=Sultanahmet camileri
```

Response:

```json
[
  {
    "place_id": "ChIJ...",
    "name": "Sultanahmet Camii",
    "address": "Sultanahmet, Fatih/İstanbul",
    "location": { "latitude": 41.0055, "longitude": 28.9768 }
  }
]
```

#### `GET /api/places/{place_id}`

Returns details about a selected place. Use a `place_id` from `/api/places`.

Request:

```
GET /api/places/ChIJ...
```

Response:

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

Request:

```
GET /api/route?origin_lat=41.0055&origin_lon=28.9768&destination_lat=41.0092&destination_lon=28.9749
```

Response:

```json
{ "distance_meters": 620, "duration_minutes": 7.5 }
```

#### `GET /api/weather`

Returns the hourly weather forecast in Istanbul time.

Request:

```
GET /api/weather?lat=41.0055&lon=28.9768
```

Response:

```json
[
  { "time": "2026-11-29T10:00", "temperature_celsius": 12.5, "precipitation_probability": 20 },
  { "time": "2026-11-29T11:00", "temperature_celsius": 13, "precipitation_probability": 0 }
]
```

### Tests

```bash
python -m unittest backend.tests.test_integrations backend.tests.test_api
```
