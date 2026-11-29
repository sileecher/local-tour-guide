from ._http import APIError, request_json


def get_hourly_forecast(latitude: float, longitude: float) -> list[dict]:
    """İstanbul yerel saatiyle saatlik sıcaklığı ve yağış olasılığını döndür."""
    data = request_json(
        "Open-Meteo",
        "api.open-meteo.com",
        "/v1/forecast",
        params={
            "latitude": latitude,
            "longitude": longitude,
            "hourly": "temperature_2m,precipitation_probability",
            "temperature_unit": "celsius",
            "timezone": "Europe/Istanbul",
        },
    )
    try:
        hourly = data["hourly"]
        return [
            {
                "time": time,
                "temperature_celsius": temperature,
                "precipitation_probability": probability,
            }
            for time, temperature, probability in zip(
                hourly["time"],
                hourly["temperature_2m"],
                hourly["precipitation_probability"],
                strict=True,
            )
        ]
    except (KeyError, TypeError, ValueError):
        raise APIError("Open-Meteo saatlik tahmin verisi eksik veya geçersiz.") from None
