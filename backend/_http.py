import json
import os
from http.client import HTTPException, HTTPSConnection
from urllib.parse import urlencode


class APIError(RuntimeError):
    """Dış servis isteği başarısız olduğunda yükseltilir."""


class RouteTooLong(APIError):
    """Rota, sağlayıcının bu ulaşım modu için izin verdiği mesafeyi aşıyor."""


def require_env(service, name):
    value = os.getenv(name, "").strip()
    if not value:
        raise APIError(f"{service} için {name} ortam değişkeni gerekli.")
    return value


def request_json(
    service, host, path, *, params=None, headers=None, payload=None, timeout=10
):
    if params:
        path = f"{path}?{urlencode(params)}"
    request_headers = {"Accept": "application/json", **(headers or {})}
    method, body = "GET", None
    if payload is not None:
        method = "POST"
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        request_headers["Content-Type"] = "application/json; charset=utf-8"

    connection = HTTPSConnection(host, timeout=timeout)
    try:
        connection.request(method, path, body=body, headers=request_headers)
        with connection.getresponse() as response:
            if response.status == 400 and service == "Geoapify" and path.startswith("/v1/routing?"):
                if b"Too long distance between locations" in response.read(2048):
                    raise RouteTooLong("Rota bu ulaşım modu için çok uzun.")
            if not 200 <= response.status < 300:
                raise APIError(f"{service} isteği başarısız (HTTP {response.status}).")
            raw_body = response.read()
    except TimeoutError:
        raise APIError(f"{service} isteği zaman aşımına uğradı.") from None
    except (OSError, HTTPException, ValueError):
        raise APIError(f"{service} ile iletişim kurulamadı.") from None
    finally:
        connection.close()

    try:
        data = json.loads(raw_body)
    except (UnicodeError, json.JSONDecodeError):
        raise APIError(f"{service} geçerli bir JSON yanıtı döndürmedi.") from None
    if not isinstance(data, dict):
        raise APIError(f"{service} beklenmeyen bir JSON yanıtı döndürdü.")
    return data


def request_bytes(
    service, host, path, *, params=None, headers=None, max_bytes, timeout=10
):
    """İkili veri (ör. resim) indir. İçerik türünü ve baytları döndürür.

    Yanıt max_bytes'tan büyükse indirmeyi bırakıp APIError yükseltir.
    """
    if params:
        path = f"{path}?{urlencode(params)}"
    connection = HTTPSConnection(host, timeout=timeout)
    try:
        connection.request("GET", path, headers=dict(headers or {}))
        with connection.getresponse() as response:
            if not 200 <= response.status < 300:
                raise APIError(f"{service} isteği başarısız (HTTP {response.status}).")
            content_type = (response.getheader("Content-Type") or "").split(";")[0].strip().lower()
            body = response.read(max_bytes + 1)
    except TimeoutError:
        raise APIError(f"{service} isteği zaman aşımına uğradı.") from None
    except (OSError, HTTPException, ValueError):
        raise APIError(f"{service} ile iletişim kurulamadı.") from None
    finally:
        connection.close()
    if len(body) > max_bytes:
        raise APIError(f"{service} yanıtı izin verilen boyutu aşıyor.")
    return content_type, body
