(function () {
  "use strict";

  const dialog = document.getElementById("location-dialog");
  const canvas = document.getElementById("map-canvas");
  const status = document.getElementById("map-status");
  const linkWrap = document.getElementById("map-link-wrap");
  const link = document.getElementById("map-link");
  const coordinates = document.getElementById("map-coordinates");
  const validation = document.getElementById("map-coordinate-error");
  const apply = document.getElementById("map-apply");
  const countryCenter = { lat: 39.0, lng: 35.0 };

  const decimal = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
  const coordinatePair = new RegExp("^\\(?\\s*(" + decimal + ")\\s*[,\\s]\\s*(" + decimal + ")\\s*\\)?$");
  const googlePinPattern = new RegExp("!3d(" + decimal + ")!4d(" + decimal + ")");
  const googleAtPattern = new RegExp("@(" + decimal + "),(" + decimal + ")");
  const googleQueryPattern = new RegExp("[?&](?:q|query|ll|center)=(" + decimal + ")(?:%2C|,)(" + decimal + ")");

  const COPY = {
    en: {
      loading: "Loading interactive map…",
      googleReady: "Click the map or drag the pin to choose a starting point.",
      osmReady: "Click the map or drag the pin to choose a starting point (OpenStreetMap).",
      osmAfterAuth: "Google Maps API could not authenticate; switched to OpenStreetMap. Click the map or drag the pin.",
      manualFallback: "Interactive map could not load. Right-click a spot in Google Maps, copy its coordinates or URL, and paste below.",
      manualAfterAuth: "Google Maps API could not authenticate and offline fallback is active. Copy coordinates or a link from Google Maps and paste below.",
      invalidCoords: "Enter valid latitude, longitude coordinates or paste a Google Maps link.",
      resolving: "Reading the Google Maps link…",
      invalidLink: "Could not find a point in this link. Paste its coordinates or pick a point on the map.",
      startingPoint: "Starting point"
    },
    tr: {
      loading: "Etkileşimli harita yükleniyor…",
      googleReady: "Başlangıç noktası seçmek için haritaya tıklayın veya pini sürükleyin.",
      osmReady: "Başlangıç noktası seçmek için haritaya tıklayın veya pini sürükleyin (OpenStreetMap).",
      osmAfterAuth: "Google Maps API doğrulanamadı; OpenStreetMap haritasına geçildi. Haritaya tıklayın veya pini sürükleyin.",
      manualFallback: "Etkileşimli harita yüklenemedi. Google Maps'te bir noktaya sağ tıklayıp koordinatları veya bağlantıyı aşağıya yapıştırın.",
      manualAfterAuth: "Google Maps API doğrulanamadı. Google Maps'ten koordinat veya bağlantı kopyalayıp aşağıya yapıştırın.",
      invalidCoords: "Geçerli enlem, boylam koordinatları girin veya Google Maps bağlantısı yapıştırın.",
      resolving: "Google Maps bağlantısı okunuyor…",
      invalidLink: "Bağlantıdan konum alınamadı. Koordinatları yapıştırın veya haritadan seçin.",
      startingPoint: "Başlangıç noktası"
    }
  };

  let currentLang = "en";
  let googleLibraryPromise = null;
  let activeProvider = null; // "google" | "leaflet" | null
  let googleMap = null;
  let googleMarker = null;
  let googleInfo = null;
  let leafletMap = null;
  let leafletMarker = null;
  let authFailed = false;
  let opening = 0;
  let linkRequest;
  let lastCenter = countryCenter;
  let lastZoom = 6;
  let statusKey = "loading";

  function t(key) {
    return (COPY[currentLang] || COPY.en)[key] || COPY.en[key];
  }

  function setStatusKey(key) {
    statusKey = key;
    status.textContent = t(key);
  }

  function toValidPoint(latText, lngText) {
    const latitude = Number(latText);
    const longitude = Number(lngText);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
  }

  function readCoordinates(raw = coordinates.value.trim()) {
    if (!raw) return null;
    for (const pattern of [coordinatePair, googlePinPattern, googleQueryPattern, googleAtPattern]) {
      const match = raw.match(pattern);
      if (match) {
        const parsed = toValidPoint(match[1], match[2]);
        if (parsed) return parsed;
      }
    }
    return null;
  }

  function formatPoint(lat, lng) {
    return lat.toFixed(6) + ", " + lng.toFixed(6);
  }

  function validate() {
    linkRequest?.abort();
    linkRequest = null;
    const valid = Boolean(readCoordinates());
    apply.disabled = !valid;
    validation.textContent = coordinates.value.trim() && !valid ? t("invalidCoords") : "";
    coordinates.setAttribute("aria-invalid", String(!valid && Boolean(coordinates.value.trim())));
  }

  function showManualFallback(reason) {
    canvas.hidden = true;
    linkWrap.hidden = false;
    setStatusKey(reason === "auth" ? "manualAfterAuth" : "manualFallback");
  }

  function destroyGoogleMap() {
    googleMap = null;
    googleMarker = null;
    googleInfo = null;
    if (activeProvider === "google") {
      activeProvider = null;
    }
  }

  function destroyLeafletMap() {
    if (leafletMap) {
      leafletMap.remove();
      leafletMap = null;
      leafletMarker = null;
    }
    if (activeProvider === "leaflet") {
      activeProvider = null;
    }
  }

  function clearPins() {
    if (googleMarker) googleMarker.setMap(null);
    if (googleInfo) googleInfo.close();
    if (leafletMarker && leafletMap) {
      leafletMap.removeLayer(leafletMarker);
      leafletMarker = null;
    }
  }

  function markGooglePoint(point) {
    if (googleMarker) {
      googleMarker.setPosition(point);
      if (!googleMarker.getMap()) googleMarker.setMap(googleMap);
      return;
    }
    if (googleInfo) {
      googleInfo.setContent(t("startingPoint"));
      googleInfo.setPosition(point);
      googleInfo.open({ map: googleMap, shouldFocus: false });
    }
  }

  function markLeafletPoint(point) {
    if (!leafletMap || !window.L) return;
    const latlng = [point.lat, point.lng];
    if (!leafletMarker) {
      leafletMarker = window.L.marker(latlng, { draggable: true }).addTo(leafletMap);
      leafletMarker.on("dragend", () => {
        const pos = leafletMarker.getLatLng();
        coordinates.value = formatPoint(pos.lat, pos.lng);
        validate();
      });
    } else {
      leafletMarker.setLatLng(latlng);
    }
  }

  function markPoint(point) {
    if (activeProvider === "google") {
      markGooglePoint(point);
    } else if (activeProvider === "leaflet") {
      markLeafletPoint(point);
    }
  }

  function mountLeafletFallback(center, zoom, reason) {
    if (!window.L || typeof window.L.map !== "function") {
      showManualFallback(reason);
      return;
    }

    if (activeProvider === "google") {
      destroyGoogleMap();
      canvas.innerHTML = "";
    }

    canvas.hidden = false;
    linkWrap.hidden = false;

    if (!leafletMap) {
      canvas.innerHTML = "";
      leafletMap = window.L.map(canvas, { zoomControl: true }).setView([center.lat, center.lng], zoom);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(leafletMap);

      leafletMap.on("click", event => {
        const point = { lat: event.latlng.lat, lng: event.latlng.lng };
        coordinates.value = formatPoint(point.lat, point.lng);
        validate();
        markLeafletPoint(point);
      });
    } else {
      leafletMap.setView([center.lat, center.lng], zoom);
    }

    activeProvider = "leaflet";
    const existing = readCoordinates();
    if (existing) {
      markLeafletPoint({ lat: existing.latitude, lng: existing.longitude });
    } else if (leafletMarker) {
      leafletMap.removeLayer(leafletMarker);
      leafletMarker = null;
    }

    setStatusKey(reason === "auth" ? "osmAfterAuth" : "osmReady");
    requestAnimationFrame(() => {
      if (leafletMap && dialog.open) leafletMap.invalidateSize();
    });
    setTimeout(() => {
      if (leafletMap && dialog.open) leafletMap.invalidateSize();
    }, 150);
  }

  function loadGoogleLibrary() {
    if (authFailed) return Promise.resolve(null);
    if (!googleLibraryPromise) {
      googleLibraryPromise = window.TourData.getMapConfig()
        .then(({ browser_key: key }) => {
          if (!key) return null;
          if (window.google?.maps?.importLibrary) {
            return window.google.maps.importLibrary("maps");
          }
          return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            const url = new URL("https://maps.googleapis.com/maps/api/js");
            url.search = new URLSearchParams({
              key,
              loading: "async",
              callback: "tourGuideMapsLoaded",
              v: "quarterly",
              region: "TR"
            });
            window.tourGuideMapsLoaded = () => {
              delete window.tourGuideMapsLoaded;
              resolve(window.google?.maps?.importLibrary("maps") || null);
            };
            window.gm_authFailure = () => {
              authFailed = true;
              googleLibraryPromise = null;
              if (activeProvider === "google") {
                destroyGoogleMap();
              }
              if (dialog.open) {
                const point = readCoordinates();
                const center = point ? { lat: point.latitude, lng: point.longitude } : lastCenter;
                const zoom = point ? 14 : lastZoom;
                mountLeafletFallback(center, zoom, "auth");
              }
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
        })
        .then(library => {
          if (!library || authFailed) {
            googleLibraryPromise = null;
            return null;
          }
          return library;
        })
        .catch(error => {
          if (!window.google?.maps?.importLibrary) googleLibraryPromise = null;
          throw error;
        });
    }
    return googleLibraryPromise;
  }

  async function showMap(center, zoom, currentOpening) {
    try {
      const library = await loadGoogleLibrary();
      if (!dialog.open || currentOpening !== opening) return;
      if (!library || authFailed) {
        mountLeafletFallback(center, zoom, authFailed ? "auth" : "no-key");
        return;
      }

      if (activeProvider === "leaflet") {
        destroyLeafletMap();
        canvas.innerHTML = "";
      }

      canvas.hidden = false;
      if (!googleMap) {
        canvas.innerHTML = "";
        googleMap = new library.Map(canvas, {
          center,
          zoom,
          clickableIcons: false,
          mapTypeControl: false,
          streetViewControl: false
        });
        const MarkerCtor = library.Marker || window.google?.maps?.Marker;
        if (MarkerCtor) {
          googleMarker = new MarkerCtor({ draggable: true });
          googleMarker.addListener("dragend", () => {
            if (authFailed) return;
            const pos = googleMarker.getPosition()?.toJSON();
            if (!pos) return;
            coordinates.value = formatPoint(pos.lat, pos.lng);
            validate();
          });
        } else {
          googleInfo = new library.InfoWindow({ content: t("startingPoint"), disableAutoPan: true });
        }
        googleMap.addListener("click", event => {
          if (!event.latLng || authFailed) return;
          const point = event.latLng.toJSON();
          coordinates.value = formatPoint(point.lat, point.lng);
          validate();
          markGooglePoint(point);
        });
      }

      if (authFailed) {
        mountLeafletFallback(center, zoom, "auth");
        return;
      }

      activeProvider = "google";
      googleMap.setCenter(center);
      googleMap.setZoom(zoom);
      const point = readCoordinates();
      if (point) {
        markGooglePoint({ lat: point.latitude, lng: point.longitude });
      } else {
        clearPins();
      }
      linkWrap.hidden = true;
      setStatusKey("googleReady");
    } catch {
      if (dialog.open && currentOpening === opening) {
        mountLeafletFallback(center, zoom, "error");
      }
    }
  }

  function syncInputToMap() {
    const point = readCoordinates();
    if (!point || canvas.hidden) return;
    const position = { lat: point.latitude, lng: point.longitude };
    if (activeProvider === "google" && googleMap) {
      googleMap.panTo(position);
      markGooglePoint(position);
    } else if (activeProvider === "leaflet" && leafletMap) {
      leafletMap.panTo([position.lat, position.lng]);
      markLeafletPoint(position);
    }
  }

  coordinates.addEventListener("input", async () => {
    validate();
    const match = coordinates.value.trim().match(/^https:\/\/maps\.app\.goo\.gl\/([A-Za-z0-9_-]{5,80})\/?(?:[?#].*)?$/i);
    if (!match) return;
    const request = new AbortController();
    linkRequest = request;
    coordinates.setAttribute("aria-invalid", "false");
    validation.textContent = t("resolving");
    try {
      const result = await window.TourData.expandMapLink(match[1], request.signal);
      if (request.signal.aborted) return;
      const point = readCoordinates(result.url);
      if (point) {
        coordinates.value = formatPoint(point.latitude, point.longitude);
        validate();
        syncInputToMap();
        return;
      }
    } catch {
      if (request.signal.aborted) return;
    }
    coordinates.setAttribute("aria-invalid", "true");
    validation.textContent = t("invalidLink");
  });
  coordinates.addEventListener("change", () => {
    const point = readCoordinates();
    if (point) {
      coordinates.value = formatPoint(point.latitude, point.longitude);
      validate();
      syncInputToMap();
    }
  });
  document.getElementById("map-cancel").addEventListener("click", () => dialog.close());
  document.getElementById("map-form").addEventListener("submit", event => {
    if (!readCoordinates()) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    linkRequest?.abort();
    clearPins();
  });

  window.TourMap = {
    setLanguage(lang) {
      currentLang = COPY[lang] ? lang : "en";
      if (dialog.open) {
        status.textContent = t(statusKey);
        validate();
      }
    },

    choose(origin) {
      if (dialog.open) return Promise.resolve(null);
      const center = origin ? { lat: origin.latitude, lng: origin.longitude } : countryCenter;
      const zoom = origin ? 14 : 6;
      lastCenter = center;
      lastZoom = zoom;

      const externalMap = new URL("https://www.google.com/maps/@");
      externalMap.search = new URLSearchParams({
        api: "1", map_action: "map", center: center.lat + "," + center.lng, zoom
      });
      link.href = externalMap.href;
      coordinates.value = origin ? formatPoint(center.lat, center.lng) : "";
      validate();
      dialog.returnValue = "";

      if (!activeProvider) {
        canvas.hidden = true;
        linkWrap.hidden = false;
        setStatusKey("loading");
      }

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
