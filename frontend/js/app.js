/* Nearby places page. */
(function () {
  "use strict";

  var Data = window.TourData;

  var CATEGORY_LABEL = { eat: "Eat", shop: "Shop", visit: "Visit" };
  var SUGGESTIONS = {
    eat: ["Cafe", "Kebab", "Bakery", "Dessert", "Tea"],
    shop: ["Bookstore", "Souvenirs", "Vintage", "Music"],
    visit: ["Museum", "Park", "History", "Viewpoint"]
  };

  var state = {
    origin: null,
    category: "eat",
    hour: 12,
    at: "",
    query: "",
    results: [],
    selectedId: null
  };

  var locationRequest;
  var searchRequest;
  var detailRequest;

  var els = {
    form: document.getElementById("search-form"),
    locateBtn: document.getElementById("locate-btn"),
    locateLabel: document.getElementById("locate-label"),
    mapBtn: document.getElementById("map-btn"),
    areaInput: document.getElementById("area-input"),
    areaBtn: document.getElementById("area-btn"),
    status: document.getElementById("location-status"),
    hour: document.getElementById("hour-select"),
    visitTime: document.getElementById("visit-time"),
    query: document.getElementById("query-input"),
    suggestions: document.getElementById("suggestions"),
    results: document.getElementById("results"),
    count: document.getElementById("result-count"),
    detail: document.getElementById("detail")
  };

  /* ---------- small helpers ---------- */

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  var istanbulClock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23"
  });

  function istanbulTime() {
    return Object.fromEntries(istanbulClock.formatToParts(new Date()).map(function (part) {
      return [part.type, Number(part.value)];
    }));
  }

  function updateVisitTime() {
    var now = istanbulTime();
    var tomorrow = state.hour < now.hour;
    var date = new Date(Date.UTC(now.year, now.month - 1, now.day + (tomorrow ? 1 : 0)));
    state.at = date.toISOString().slice(0, 10) + "T" + pad(state.hour) + ":00";
    els.visitTime.textContent = (tomorrow ? "Tomorrow" : "Today") + " · Türkiye time";
  }

  function formatDistance(m) {
    return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1) + " km";
  }

  var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';

  function ratingText(rating) {
    return Number.isFinite(rating) ? STAR + rating.toFixed(1) : "Unrated";
  }

  var WEATHER_ICONS = {
    sunny:
      '<circle cx="32" cy="32" r="11" fill="#f2b01e"/><g stroke="#f2b01e" stroke-width="4" stroke-linecap="round">' +
      '<path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M49 15l-4 4M19 45l-4 4"/></g>',
    clear:
      '<path d="M42 12a20 20 0 1 0 12 32A22 22 0 0 1 42 12z" fill="#7d8fcf"/>' +
      '<circle cx="50" cy="16" r="2" fill="#c5cdf0"/><circle cx="56" cy="28" r="1.500" fill="#c5cdf0"/>',
    partly:
      '<circle cx="24" cy="24" r="9" fill="#f2b01e"/>' +
      '<path d="M22 50a10 10 0 0 1 1-20 14 14 0 0 1 27 4 8 8 0 0 1 0 16z" fill="#c9d6dc"/>',
    cloudy:
      '<path d="M16 50a11 11 0 0 1 1-22 15 15 0 0 1 29 4 9 9 0 0 1 1 18z" fill="#aebdc4"/>',
    rain:
      '<path d="M16 38a11 11 0 0 1 1-22 15 15 0 0 1 29 4 9 9 0 0 1 1 18z" fill="#aebdc4"/>' +
      '<g stroke="#3d86c6" stroke-width="3.500" stroke-linecap="round"><path d="M22 46l-3 8M33 46l-3 8M44 46l-3 8"/></g>'
  };

  function weatherIcon(condition) {
    return (
      '<svg class="weather-icon" viewBox="0 0 64 64" aria-hidden="true">' +
      (WEATHER_ICONS[condition] || WEATHER_ICONS.cloudy) +
      "</svg>"
    );
  }

  function weatherCondition(code, daylight) {
    if (!Number.isFinite(code)) { return [null, ""]; }
    if (code === 0) { return daylight ? ["sunny", "Sunny"] : ["clear", "Clear"]; }
    if (code < 3) { return ["partly", "Partly cloudy"]; }
    if (code === 3) { return ["cloudy", "Overcast"]; }
    if (code === 45 || code === 48) { return ["cloudy", "Fog"]; }
    if (code >= 95) { return ["rain", "Thunderstorms"]; }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) { return ["cloudy", "Snow"]; }
    return ["rain", code < 60 ? "Drizzle" : "Rain"];
  }

  var EMPTY_ART = {
    pin: '<svg class="empty-art" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.200 7 13 7 13s7-7.800 7-13a7 7 0 0 0-7-7zm0 9.500A2.500 2.500 0 1 1 12 6.500a2.500 2.500 0 0 1 0 5z"/></svg>',
    search: '<svg class="empty-art" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.500 14h-.8l-.3-.3A6.500 6.500 0 1 0 14 15.500l.3.3v.8l5 5 1.500-1.500-5-5zm-6 0a4.500 4.500 0 1 1 0-9 4.500 4.500 0 0 1 0 9z"/></svg>'
  };

  function emptyBlock(art, title, text) {
    return (
      '<div class="empty">' + EMPTY_ART[art] +
      '<div class="empty-title">' + esc(title) + "</div><p>" + esc(text) + "</p></div>"
    );
  }

  /* ---------- setup ---------- */

  function setupHours() {
    state.hour = (istanbulTime().hour + 1) % 24;
    for (var h = 0; h <= 23; h++) {
      var opt = document.createElement("option");
      opt.value = h;
      opt.textContent = pad(h) + ":00";
      if (h === state.hour) { opt.selected = true; }
      els.hour.appendChild(opt);
    }
  }

  function renderSuggestions() {
    var list = SUGGESTIONS[state.category] || [];
    var html = '<span class="chips-label">Try:</span>';
    list.forEach(function (word) {
      var active = state.query.toLowerCase() === word.toLowerCase() ? " active" : "";
      html += '<button type="button" class="chip' + active + '" data-word="' + esc(word) + '">' + esc(word) + "</button>";
    });
    els.suggestions.innerHTML = html;
  }

  /* ---------- location ---------- */

  function setStatus(text, kind) {
    els.status.textContent = text;
    els.status.className = "status-line" + (kind ? " " + kind : "");
  }

  function setOrigin(origin) {
    state.origin = origin;
    setStatus("Searching around " + origin.label + ".", "ok");
    readForm();
    runSearch();
  }

  function resetLocateButton() {
    els.locateBtn.disabled = false;
    els.locateLabel.textContent = "Use my location";
  }

  function beginLocationRequest() {
    locationRequest?.abort();
    locationRequest = new AbortController();
    resetLocateButton();
    return locationRequest;
  }

  async function useMapLocation() {
    var point = await window.TourMap.choose(state.origin);
    if (!point) { return; }
    locationRequest?.abort();
    locationRequest = null;
    resetLocateButton();
    els.areaInput.value = "";
    setOrigin({ ...point, label: "the point selected on Google Maps" });
  }

  function finishLocationRequest(request) {
    if (request.signal.aborted) { return false; }
    locationRequest = null;
    resetLocateButton();
    return true;
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setStatus("Your browser does not support location. Please enter an area instead.", "warn");
      return;
    }
    var request = beginLocationRequest();
    var previousArea = els.areaInput.value;
    els.locateBtn.disabled = true;
    els.locateLabel.textContent = "Locating...";
    setStatus("Waiting for your browser to share your location.");

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (!finishLocationRequest(request)) { return; }
        if (els.areaInput.value === previousArea) { els.areaInput.value = ""; }
        setOrigin({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          label: "your location"
        });
      },
      function (err) {
        if (!finishLocationRequest(request)) { return; }
        var msg = "We could not get your location. Please enter an area instead.";
        if (err.code === 1) {
          msg = "Location permission was denied. Allow it in your browser, or enter an area instead.";
        } else if (err.code === 2) {
          msg = "Your position is not available right now. Please enter an area instead.";
        } else if (err.code === 3) {
          msg = "Finding your location took too long. Check that location services are turned on for your device, then try again or enter an area instead.";
        }
        setStatus(msg, "warn");
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 60000 }
    );
  }

  async function useTypedArea() {
    var text = els.areaInput.value.trim();
    if (!text) {
      setStatus("Enter an area, for example Kızılay, Ankara.", "warn");
      return;
    }
    var request = beginLocationRequest();
    state.origin = null;
    runSearch();
    setStatus("Looking up " + text + "...");
    try {
      var area = await Data.findArea(text, request.signal);
      if (!finishLocationRequest(request)) { return; }
      if (!area) {
        setStatus('No location found for "' + text + '". Try adding a city name.', "warn");
        return;
      }
      setOrigin({ ...area, label: text, area: text });
    } catch (error) {
      if (!finishLocationRequest(request)) { return; }
      setStatus("Could not look up the area. " + error.message, "warn");
    }
  }

  /* ---------- search and list ---------- */

  function renderLoadingList() {
    els.count.textContent = "0";
    els.results.setAttribute("aria-busy", "true");
    els.results.innerHTML = emptyBlock("search", "Searching nearby", "Looking for places that match your filters.");
  }

  function renderList() {
    els.results.removeAttribute("aria-busy");
    els.count.textContent = state.results.length;

    if (!state.origin) {
      els.results.innerHTML = emptyBlock(
        "pin",
        "Pick a starting point",
        "Use your location, pick on Google Maps or enter an area to see nearby places."
      );
      return;
    }

    if (!state.results.length) {
      els.results.innerHTML = emptyBlock(
        "search",
        "No places match",
        "Try another search term, time or area."
      );
      return;
    }

    var html = "";
    state.results.forEach(function (p, i) {
      var selected = p.place_id === state.selectedId;
      html +=
        '<button type="button" class="place-item cat-' + state.category + (selected ? " selected" : "") +
        '" data-id="' + esc(p.place_id) + '" aria-pressed="' + selected + '">' +
        '<span class="rank">' + (i + 1) + "</span>" +
        '<span><span class="place-name">' + esc(p.name) + "</span>" +
        '<span class="place-meta">' + esc(p.type || CATEGORY_LABEL[state.category]) + "</span></span>" +
        '<span class="place-side"><span class="place-dist">' + formatDistance(p.distance_meters) + "</span>" +
        '<span class="place-rate">' + ratingText(p.rating) + "</span></span>" +
        "</button>";
    });
    els.results.innerHTML = html;
  }

  async function runSearch() {
    renderSuggestions();
    updateVisitTime();
    searchRequest?.abort();
    detailRequest?.abort();
    state.results = [];
    if (!state.origin) {
      state.selectedId = null;
      renderList();
      renderDetail();
      return;
    }

    var request = new AbortController();
    searchRequest = request;
    renderLoadingList();
    els.detail.className = "panel detail-panel";
    els.detail.innerHTML = emptyBlock("pin", "Select a place", "Details will appear when matches are ready.");

    try {
      var list = await Data.searchPlaces(state, request.signal);
      if (request.signal.aborted) { return; }
      state.results = list;
      var stillThere = list.some(function (p) { return p.place_id === state.selectedId; });
      if (!stillThere) { state.selectedId = list[0]?.place_id || null; }
      renderList();
      renderDetail();
    } catch (error) {
      if (request.signal.aborted) { return; }
      state.selectedId = null;
      els.results.removeAttribute("aria-busy");
      els.results.innerHTML = emptyBlock("search", "Could not load places", error.message);
      els.detail.innerHTML = emptyBlock("pin", "Select a place", "Run the search again to see details.");
    }
  }

  /* ---------- detail ---------- */

  function selectedPlace() {
    return state.results.find(function (place) { return place.place_id === state.selectedId; });
  }

  function bindVisitTip(context, signal) {
    var button = document.getElementById("d-tip-button");
    var output = document.getElementById("d-tip-output");
    button.disabled = false;
    button.addEventListener("click", async function () {
      button.disabled = true;
      output.hidden = false;
      output.textContent = "Asking Gemini…";
      try {
        var tip = await Data.getVisitTip(context, signal);
        if (!signal.aborted) { output.textContent = tip; }
      } catch {
        if (!signal.aborted) { output.textContent = "Gemini is unavailable right now. Try again."; }
      } finally {
        if (!signal.aborted) { button.disabled = false; }
      }
    });
  }

  async function renderDetail() {
    detailRequest?.abort();
    var place = selectedPlace();

    if (!place) {
      els.detail.className = "panel detail-panel";
      els.detail.innerHTML = state.origin && !state.results.length
        ? emptyBlock("search", "Nothing to show", "There is no place to show details for. Change your search to see more.")
        : emptyBlock("pin", "Select a place", "Choose a place on the left to see its rating, walking time and the weather.");
      return;
    }

    var request = new AbortController();
    detailRequest = request;
    var visitAt = state.at;
    var category = state.category;
    els.detail.className = "panel detail-panel cat-" + state.category;

    var skeleton = '<span class="skeleton"></span>';
    els.detail.innerHTML =
      '<div class="detail-top">' +
      '<span class="tag">' + CATEGORY_LABEL[state.category] + "</span>" +
      (place.type ? '<span class="tag tag-soft">' + esc(place.type) + "</span>" : "") +
      '<h2 class="detail-name">' + esc(place.name) + "</h2>" +
      '<p class="detail-address">' + esc(place.address || "Address unavailable") + "</p>" +
      '<span class="place-source" translate="no">Google Maps</span></div>' +
      '<div class="detail-body">' +
      '<div class="stat-grid">' +
      '<div class="stat"><div class="stat-label">Rating</div><div class="stat-value" id="d-rating">' +
      ratingText(place.rating) + "</div>" +
      '<div class="stat-sub" id="d-rating-sub">&nbsp;</div></div>' +
      '<div class="stat"><div class="stat-label">Walking time</div><div class="stat-value" id="d-walk">' + skeleton + "</div>" +
      '<div class="stat-sub" id="d-walk-sub">&nbsp;</div></div>' +
      '<div class="stat"><div class="stat-label">Weather at ' + pad(state.hour) + ':00</div><div class="stat-value" id="d-weather">' + skeleton + "</div>" +
      '<div class="stat-sub" id="d-weather-sub">&nbsp;</div></div>' +
      "</div>" +
      '<ul class="info-list">' +
      "<li><span>At the selected time</span><span>" + (place.open_at ? "Open" : "Hours unavailable") + "</span></li>" +
      "<li><span>Straight-line distance</span><span>" + formatDistance(place.distance_meters) + "</span></li>" +
      "</ul>" +
      '<details class="opening-hours" id="d-hours" hidden><summary>Regular opening hours</summary><ul></ul></details>' +
      '<section class="visit-tip" aria-label="Gemini visit tip">' +
      '<button id="d-tip-button" class="btn btn-outline-dark" type="button" disabled>Get a Gemini tip</button>' +
      '<p class="visit-tip-output" id="d-tip-output" role="status" hidden></p></section>' +
      "</div>";

    var signal = request.signal;
    var [placeResult, routeResult, weatherResult] = await Promise.allSettled([
      Data.getPlaceDetails(place.place_id, signal),
      Data.getRoute(state.origin, place.location, signal),
      Data.getWeather(place.location, visitAt, signal)
    ]);
    if (signal.aborted) { return; }

    var details = placeResult.value;
    var route = routeResult.value;
    var weather = weatherResult.value;
    bindVisitTip({
      category: category,
      visit_at: visitAt,
      walking_minutes: route?.duration_minutes,
      temperature_celsius: weather?.temperature_celsius,
      precipitation_probability: weather?.precipitation_probability
    }, signal);
    document.getElementById("d-rating").innerHTML = ratingText(details?.rating ?? place.rating);
    document.getElementById("d-rating-sub").textContent = Number.isFinite(details?.user_rating_count)
      ? details.user_rating_count.toLocaleString("en-US") + " reviews"
      : "Review count unavailable";
    var schedule = details?.opening_hours?.weekdayDescriptions;
    if (schedule?.length) {
      var hours = document.getElementById("d-hours");
      hours.querySelector("ul").innerHTML = schedule.map(function (day) {
        return "<li>" + esc(day) + "</li>";
      }).join("");
      hours.hidden = false;
    }

    document.getElementById("d-walk").textContent = route ? Math.round(route.duration_minutes) + " min" : "Unavailable";
    document.getElementById("d-walk-sub").textContent = route ? formatDistance(route.distance_meters) + " on foot" : "";
    if (!weather) {
      document.getElementById("d-weather").textContent = "Unavailable";
      return;
    }
    var [icon, description] = weatherCondition(weather.weather_code, weather.is_day);
    var temperature = Number.isFinite(weather.temperature_celsius) ? weather.temperature_celsius + "°C" : "Unavailable";
    document.getElementById("d-weather").innerHTML = (icon ? weatherIcon(icon) : "") + temperature;
    var conditions = [description];
    if (Number.isFinite(weather.precipitation_probability)) {
      conditions.push(weather.precipitation_probability + "% chance of precipitation");
    }
    if (Number.isFinite(weather.wind_speed_kmh)) {
      conditions.push("wind " + weather.wind_speed_kmh + " km/h");
    }
    document.getElementById("d-weather-sub").textContent = conditions.filter(Boolean).join(" · ");
  }

  /* ---------- events ---------- */

  function readForm() {
    state.category = els.form.elements.category.value;
    state.hour = parseInt(els.hour.value, 10);
    state.query = els.query.value.trim();
  }

  els.locateBtn.addEventListener("click", useMyLocation);

  els.mapBtn.addEventListener("click", useMapLocation);

  els.areaBtn.addEventListener("click", useTypedArea);

  els.areaInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      useTypedArea();
    }
  });

  els.form.addEventListener("submit", function (e) {
    e.preventDefault();
    readForm();
    var area = els.areaInput.value.trim();
    if (area && area !== state.origin?.area) {
      useTypedArea();
      return;
    }
    if (!area && state.origin?.area) { state.origin = null; }
    if (!state.origin && !locationRequest) {
      setStatus("Choose a starting point with your location, Google Maps or an area name.", "warn");
    }
    runSearch();
  });

  els.form.addEventListener("change", function (e) {
    if (e.target.name === "category") {
      els.query.value = "";
    }
    if (e.target.name === "category" || e.target.id === "hour-select") {
      readForm();
      runSearch();
    }
  });

  els.suggestions.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) { return; }
    els.query.value = chip.getAttribute("data-word");
    readForm();
    runSearch();
  });

  els.results.addEventListener("click", function (e) {
    var item = e.target.closest(".place-item");
    if (!item || item.classList.contains("selected")) { return; }
    var selected = els.results.querySelector(".selected");
    selected?.classList.remove("selected");
    selected?.setAttribute("aria-pressed", "false");
    item.classList.add("selected");
    item.setAttribute("aria-pressed", "true");
    state.selectedId = item.getAttribute("data-id");
    renderDetail();
  });

  /* ---------- start ---------- */

  setupHours();
  readForm();
  runSearch();
})();
