from ._http import request_json, require_env

SERVICE = "Geoapify"
HOST = "api.geoapify.com"


def geocode_location(query: str) -> dict[str, float] | None:
    """Türkiye içindeki en iyi adres eşleşmesinin koordinatlarını döndür."""
    data = request_json(
        SERVICE,
        HOST,
        "/v1/geocode/search",
        params={
            "text": query,
            "lang": "tr",
            "filter": "countrycode:tr",
            "limit": 1,
            "format": "json",
            "apiKey": require_env(SERVICE, "GEOAPIFY_API_KEY"),
        },
    )
    results = data.get("results", [])
    if not results:
        return None
    return {"latitude": results[0]["lat"], "longitude": results[0]["lon"]}


def reverse_geocode(latitude: float, longitude: float, *, language: str = "tr") -> str | None:
    """Koordinat için okunabilir kısa konum etiketi döndür."""
    data = request_json(
        SERVICE,
        HOST,
        "/v1/geocode/reverse",
        params={
            "lat": latitude,
            "lon": longitude,
            "lang": language,
            "limit": 1,
            "format": "json",
            "apiKey": require_env(SERVICE, "GEOAPIFY_API_KEY"),
        },
    )
    results = data.get("results", [])
    if not results:
        return None
    item = results[0]
    parts = [
        part for part in (
            item.get("suburb") or item.get("neighbourhood") or item.get("district"),
            item.get("city") or item.get("county") or item.get("state"),
        )
        if part
    ]
    if parts:
        # Remove consecutive duplicates (e.g. district == city)
        unique = list(dict.fromkeys(parts))
        return ", ".join(unique)
    return item.get("formatted") or item.get("address_line1")


def _route_geometry(feature: dict) -> list[list[float]] | None:
    """Rota çizgisini Leaflet'in beklediği [enlem, boylam] sırasında döndür.

    Geoapify GeoJSON'da [boylam, enlem] sırası kullanır ve çizgi, etap başına
    bir parça olan MultiLineString olabilir. Parçalar tek listede birleştirilir.
    """
    geometry = feature.get("geometry")
    if not isinstance(geometry, dict):
        return None
    coordinates = geometry.get("coordinates")
    if geometry.get("type") == "LineString":
        coordinates = [coordinates]
    elif geometry.get("type") != "MultiLineString":
        return None
    if not isinstance(coordinates, list):
        return None

    points: list[list[float]] = []
    for line in coordinates:
        if not isinstance(line, list):
            continue
        for point in line:
            if (
                not isinstance(point, (list, tuple))
                or len(point) < 2
                or not all(isinstance(value, (int, float)) for value in point[:2])
            ):
                continue
            latlon = [point[1], point[0]]
            # Etap sonu ile sonraki etap başı aynı noktadır, tekrar eklenmez.
            if not points or points[-1] != latlon:
                points.append(latlon)
    return points if len(points) >= 2 else None


def get_walking_route(
    origin: dict[str, float], destination: dict[str, float], *, mode: str = "walk"
) -> dict | None:
    """Rotanın mesafesini metre, tahmini süresini dakika olarak döndür (walk, bicycle, drive)."""
    api_key = require_env(SERVICE, "GEOAPIFY_API_KEY")
    waypoints = "|".join(
        f"{point['latitude']},{point['longitude']}" for point in (origin, destination)
    )
    data = request_json(
        SERVICE,
        HOST,
        "/v1/routing",
        params={
            "waypoints": waypoints, "mode": mode, "units": "metric", "apiKey": api_key,
        },
    )
    routes = data.get("features", [])
    if not routes:
        return None
    route = routes[0]["properties"]
    result = {"distance_meters": route["distance"], "duration_minutes": route["time"] / 60}
    geometry = _route_geometry(routes[0])
    if geometry:
        result["geometry"] = geometry
    return result


def get_multi_stop_walking_route(
    waypoints: list[dict[str, float]], *, mode: str = "walk"
) -> dict | None:
    """Birden fazla durak için toplam mesafeyi, süreyi ve etap detaylarını döndür."""
    if len(waypoints) < 2:
        return None
    api_key = require_env(SERVICE, "GEOAPIFY_API_KEY")
    encoded = "|".join(
        f"{point['latitude']},{point['longitude']}" for point in waypoints
    )
    data = request_json(
        SERVICE,
        HOST,
        "/v1/routing",
        params={
            "waypoints": encoded, "mode": mode, "units": "metric", "apiKey": api_key,
        },
    )
    routes = data.get("features", [])
    if not routes:
        return None
    props = routes[0]["properties"]
    raw_legs = props.get("legs") or []
    legs = [
        {"distance_meters": leg["distance"], "duration_minutes": leg["time"] / 60}
        for leg in raw_legs
        if "distance" in leg and "time" in leg
    ]
    if not legs:
        legs = [{"distance_meters": props["distance"], "duration_minutes": props["time"] / 60}]
    result = {
        "total_distance_meters": props["distance"],
        "total_duration_minutes": props["time"] / 60,
        "legs": legs,
    }
    geometry = _route_geometry(routes[0])
    if geometry:
        result["geometry"] = geometry
    return result
