(function () {
  "use strict";

  const defaultQueries = {
    eat: "restoranlar",
    shop: "alışveriş",
    visit: "gezilecek yerler"
  };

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

    async findArea(query, signal) {
      try {
        return await get("/location", { q: query }, signal);
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },

    searchPlaces({ origin, category, query, at }, signal) {
      return get("/places", {
        q: query || defaultQueries[category],
        lat: origin.latitude,
        lon: origin.longitude,
        category,
        at
      }, signal);
    },

    getPlaceDetails(id, signal) {
      return get("/places/" + encodeURIComponent(id), null, signal);
    },

    getRoute(origin, destination, signal) {
      return get("/route", {
        origin_lat: origin.latitude,
        origin_lon: origin.longitude,
        destination_lat: destination.latitude,
        destination_lon: destination.longitude
      }, signal);
    },

    async getWeather(location, at, signal) {
      const forecast = await get("/weather", { lat: location.latitude, lon: location.longitude }, signal);
      return forecast.find(hour => hour.time === at) || null;
    },

    async getVisitTip(data, signal) {
      const response = await request("/visit-tip", { data, signal });
      return response.tip;
    }
  };
})();
