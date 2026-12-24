(function () {
  "use strict";

  const DETAIL_TTL_MS = 5 * 60 * 1000;
  const ROUTE_TTL_MS = 5 * 60 * 1000;
  const WEATHER_TTL_MS = 10 * 60 * 1000;

  const detailCache = new Map();
  const routeCache = new Map();
  const itineraryCache = new Map();
  const weatherCache = new Map();

  function readCache(cache, key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  function writeCache(cache, key, value, ttlMs) {
    if (cache.size > 100) {
      cache.delete(cache.keys().next().value);
    }
    cache.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  }

  async function request(path, { parameters, data, signal } = {}) {
    const query = parameters ? "?" + new URLSearchParams(parameters) : "";
    const options = { signal, cache: "no-store" };
    if (data) {
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(data);
    }
    const response = await fetch("/api" + path + query, options);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const message = typeof body?.detail === "string" ? body.detail : "The server could not complete the request.";
      const error = new Error(message);
      error.status = response.status;
      error.code = body?.code;
      throw error;
    }
    return response.json();
  }

  function get(path, parameters, signal) {
    return request(path, { parameters, signal });
  }

  window.TourData = {
    getMapConfig() {
      return request("/map-config");
    },

    expandMapLink(code, signal) {
      return get("/map-link", { code }, signal);
    },

    async findArea(query, language, signal) {
      try {
        return await get("/location", { q: query, lang: language }, signal);
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },

    async reverseArea(point, lang, signal) {
      try {
        const res = await get(
          "/reverse-location",
          { lat: point.latitude, lon: point.longitude, lang: lang || "tr" },
          signal
        );
        return res;
      } catch {
        return null;
      }
    },

    searchPlaces({ origin, category, query, at, lang, radius, sort }, signal) {
      const parameters = {
        lat: origin.latitude,
        lon: origin.longitude,
        category,
        at,
        lang: lang === "en" ? "en" : "tr"
      };
      if (radius) parameters.radius_meters = radius;
      if (sort) parameters.sort = sort;
      // Without a place name, the backend uses Nearby Search for the category.
      const name = (query || "").trim();
      if (name) parameters.q = name;
      return get("/places", parameters, signal);
    },

    async getPlaceDetails(id, langOrSignal, maybeSignal) {
      const hasLang = typeof langOrSignal === "string";
      const lang = hasLang ? langOrSignal : "tr";
      const signal = hasLang ? maybeSignal : langOrSignal;
      const key = lang + ":" + id;
      const cached = readCache(detailCache, key);
      if (cached) return cached;
      const details = await get("/places/" + encodeURIComponent(id), { lang }, signal);
      return writeCache(detailCache, key, details, DETAIL_TTL_MS);
    },

    async getSelectedPlace(id, { origin, at, lang }, signal) {
      const parameters = { at, lang };
      if (origin) {
        parameters.lat = origin.latitude;
        parameters.lon = origin.longitude;
      }
      const { place, ...details } = await get("/places/" + encodeURIComponent(id), parameters, signal);
      writeCache(detailCache, lang + ":" + place.place_id, details, DETAIL_TTL_MS);
      return place;
    },

    async getRoute(origin, destination, mode, signal) {
      const travelMode = mode || "walk";
      const key = [
        travelMode,
        origin.latitude.toFixed(4),
        origin.longitude.toFixed(4),
        destination.latitude.toFixed(4),
        destination.longitude.toFixed(4)
      ].join("|");
      const cached = readCache(routeCache, key);
      if (cached) return cached;
      const route = await get("/route", {
        origin_lat: origin.latitude,
        origin_lon: origin.longitude,
        destination_lat: destination.latitude,
        destination_lon: destination.longitude,
        mode: travelMode
      }, signal);
      return writeCache(routeCache, key, route, ROUTE_TTL_MS);
    },

    async getWeather(location, at, signal) {
      const key = location.latitude.toFixed(2) + "," + location.longitude.toFixed(2);
      let forecast = readCache(weatherCache, key);
      if (!forecast) {
        forecast = await get("/weather", { lat: location.latitude, lon: location.longitude }, signal);
        writeCache(weatherCache, key, forecast, WEATHER_TTL_MS);
      }
      return forecast.find(hour => hour.time === at) || null;
    },

    async getVisitTip(data, signal) {
      const response = await request("/visit-tip", { data, signal });
      return response.tip;
    },

    async resolvePlace({ query, origin, at, lang }, signal) {
      const parameters = {
        q: query,
        lang: lang === "en" ? "en" : "tr"
      };
      if (origin && Number.isFinite(origin.latitude) && Number.isFinite(origin.longitude)) {
        parameters.lat = origin.latitude;
        parameters.lon = origin.longitude;
      }
      if (at) parameters.at = at;
      try {
        return await get("/places/resolve", parameters, signal);
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },

    sendChat(payload, signal) {
      return request("/chat", { data: payload, signal });
    },

    async getItineraryRoute(waypoints, mode, signal) {
      const travelMode = mode || "walk";
      const key = travelMode + "|" + waypoints
        .map(p => p.latitude.toFixed(4) + "," + p.longitude.toFixed(4))
        .join("|");
      const cached = readCache(itineraryCache, key);
      if (cached) return cached;
      const route = await request("/itinerary-route", {
        data: {
          waypoints: waypoints.map(p => ({ latitude: p.latitude, longitude: p.longitude })),
          mode: travelMode
        },
        signal
      });
      return writeCache(itineraryCache, key, route, ROUTE_TTL_MS);
    }
  };
})();
