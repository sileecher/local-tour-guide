from ._http import APIError, request_json
from .settings import visit_timezone


def get_hourly_forecast(latitude: float, longitude: float) -> list[dict]:
    """Seçilen yerin yerel saatiyle saatlik hava durumu tahminini döndür."""
    data = request_json(
        "Open-Meteo",
        "api.open-meteo.com",
        "/v1/forecast",
        params={
            "latitude": latitude,
            "longitude": longitude,
            "hourly": "temperature_2m,precipitation_probability,weather_code,wind_speed_10m,is_day",
            "temperature_unit": "celsius",
            "timezone": visit_timezone() or "auto",
        },
    )
    try:
        hourly = data["hourly"]
        return [
            {
                "time": time,
                "temperature_celsius": temperature,
                "precipitation_probability": probability,
                "weather_code": code,
                "wind_speed_kmh": wind_speed,
                "is_day": is_day,
            }
            for time, temperature, probability, code, wind_speed, is_day in zip(
                hourly["time"],
                hourly["temperature_2m"],
                hourly["precipitation_probability"],
                hourly["weather_code"],
                hourly["wind_speed_10m"],
                hourly["is_day"],
                strict=True,
            )
        ]
    except (KeyError, TypeError, ValueError):
        raise APIError("Open-Meteo saatlik tahmin verisi eksik veya geçersiz.") from None
