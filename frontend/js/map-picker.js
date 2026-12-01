(function () {
  "use strict";

  const dialog = document.getElementById("location-dialog");
  const canvas = document.getElementById("map-canvas");
  const status = document.getElementById("map-status");
  const link = document.getElementById("map-link");
  const coordinates = document.getElementById("map-coordinates");
  const validation = document.getElementById("map-coordinate-error");
  const apply = document.getElementById("map-apply");
  const countryCenter = { lat: 39.0, lng: 35.0 };
  const decimal = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
  const coordinatePair = new RegExp("^(" + decimal + ")\\s*,\\s*(" + decimal + ")$");
  let libraryPromise;
  let map;
  let pin;
  let authFailed = false;
  let opening = 0;

  function readCoordinates() {
    const match = coordinates.value.trim().match(coordinatePair);
    if (!match) return null;
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
  }

  function validate() {
    const valid = Boolean(readCoordinates());
    apply.disabled = !valid;
    validation.textContent = coordinates.value.trim() && !valid
      ? "Enter valid decimal coordinates in latitude, longitude order."
      : "";
    coordinates.setAttribute("aria-invalid", String(!valid && Boolean(coordinates.value.trim())));
  }

  function showFallback() {
    canvas.hidden = true;
    link.parentElement.hidden = false;
    status.textContent = "Right-click a spot in Google Maps, copy its coordinates and paste them below.";
  }

  function loadLibrary() {
    if (!libraryPromise) {
      libraryPromise = window.TourData.getMapConfig().then(({ browser_key: key }) => {
        if (!key) return null;
        return new Promise((resolve, reject) => {
          const script = document.createElement("script");
          const url = new URL("https://maps.googleapis.com/maps/api/js");
          url.search = new URLSearchParams({
            key, loading: "async", callback: "tourGuideMapsLoaded", v: "quarterly", region: "TR"
          });
          window.tourGuideMapsLoaded = () => {
            delete window.tourGuideMapsLoaded;
            resolve(window.google?.maps?.importLibrary("maps") || null);
          };
          window.gm_authFailure = () => {
            authFailed = true;
            if (dialog.open) showFallback();
            resolve(null);
          };
          script.async = true;
          script.src = url.href;
          script.addEventListener("error", () => {
            script.remove();
            delete window.tourGuideMapsLoaded;
            reject(new Error("Google Maps did not load"));
          }, { once: true });
          document.head.appendChild(script);
        });
      }).catch(error => {
        if (!window.google?.maps?.importLibrary) libraryPromise = null;
        throw error;
      });
    }
    return libraryPromise;
  }

  function markPoint(point) {
    pin.setPosition(point);
    pin.open({ map, shouldFocus: false });
  }

  async function showMap(center, zoom, currentOpening) {
    try {
      const library = await loadLibrary();
      if (!dialog.open || currentOpening !== opening) return;
      if (!library || authFailed) {
        showFallback();
        return;
      }
      canvas.hidden = false;
      if (!map) {
        map = new library.Map(canvas, {
          center,
          zoom,
          clickableIcons: false,
          mapTypeControl: false,
          streetViewControl: false
        });
        pin = new library.InfoWindow({ content: "Starting point", disableAutoPan: true });
        map.addListener("click", event => {
          if (!event.latLng || authFailed) return;
          const point = event.latLng.toJSON();
          coordinates.value = point.lat.toFixed(6) + ", " + point.lng.toFixed(6);
          validate();
          markPoint(point);
        });
      }
      if (authFailed) return;
      map.setCenter(center);
      map.setZoom(zoom);
      const point = readCoordinates();
      if (point) markPoint({ lat: point.latitude, lng: point.longitude });
      link.parentElement.hidden = true;
      status.textContent = "Click the map to mark a point, then use that location.";
    } catch {
      if (dialog.open && currentOpening === opening) showFallback();
    }
  }

  coordinates.addEventListener("input", validate);
  coordinates.addEventListener("change", () => {
    const point = readCoordinates();
    if (!point || canvas.hidden) return;
    const position = { lat: point.latitude, lng: point.longitude };
    map.panTo(position);
    markPoint(position);
  });
  document.getElementById("map-cancel").addEventListener("click", () => dialog.close());
  document.getElementById("map-form").addEventListener("submit", event => {
    if (!readCoordinates()) event.preventDefault();
  });
  dialog.addEventListener("close", () => pin?.close());

  window.TourMap = {
    choose(origin) {
      if (dialog.open) return Promise.resolve(null);
      const center = origin ? { lat: origin.latitude, lng: origin.longitude } : countryCenter;
      const zoom = origin ? 14 : 6;
      const externalMap = new URL("https://www.google.com/maps/@");
      externalMap.search = new URLSearchParams({
        api: "1", map_action: "map", center: center.lat + "," + center.lng, zoom
      });
      link.href = externalMap.href;
      coordinates.value = origin ? center.lat + ", " + center.lng : "";
      validate();
      showFallback();
      dialog.returnValue = "";

      const decision = new Promise(resolve => {
        dialog.addEventListener("close", () => {
          resolve(dialog.returnValue === "use" ? readCoordinates() : null);
        }, { once: true });
      });
      dialog.showModal();
      showMap(center, zoom, ++opening);
      return decision;
    }
  };
})();
