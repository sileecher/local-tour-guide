from ._http import request_json, require_env

SERVICE = "Geoapify"
HOST = "api.geoapify.com"


def geocode_location(query: str) -> dict[str, float] | None:
    """En iyi adres eşleşmesinin koordinatlarını döndür."""
    data = request_json(
        SERVICE,
        HOST,
        "/v1/geocode/search",
        params={
            "text": query,
            "lang": "tr",
            "limit": 1,
            "format": "json",
            "apiKey": require_env(SERVICE, "GEOAPIFY_API_KEY"),
        },
    )
    results = data.get("results", [])
    if not results:
        return None
    return {"latitude": results[0]["lat"], "longitude": results[0]["lon"]}


def get_walking_route(
    origin: dict[str, float], destination: dict[str, float]
) -> dict[str, float] | None:
    """Yürüyüş rotasının mesafesini metre, tahmini süresini dakika olarak döndür."""
    api_key = require_env(SERVICE, "GEOAPIFY_API_KEY")
    waypoints = "|".join(
        f"{point['latitude']},{point['longitude']}" for point in (origin, destination)
    )
    data = request_json(
        SERVICE,
        HOST,
        "/v1/routing",
        params={
            "waypoints": waypoints, "mode": "walk", "units": "metric", "apiKey": api_key,
        },
    )
    routes = data.get("features", [])
    if not routes:
        return None
    route = routes[0]["properties"]
    return {"distance_meters": route["distance"], "duration_minutes": route["time"] / 60}
