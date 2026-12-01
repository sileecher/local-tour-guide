/*
 * Nearby places page.
 * Talks to the data layer only through window.TourData (see sample-data.js).
 */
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
    origin: null, /* { lat, lng, label } */
    category: "eat",
    hour: 12,
    query: "",
    results: [],
    selectedId: null
  };

  var searchToken = 0;
  var detailToken = 0;

  var els = {
    form: document.getElementById("search-form"),
    locateBtn: document.getElementById("locate-btn"),
    locateLabel: document.getElementById("locate-label"),
    areaInput: document.getElementById("area-input"),
    areaBtn: document.getElementById("area-btn"),
    areaList: document.getElementById("area-list"),
    status: document.getElementById("location-status"),
    hour: document.getElementById("hour-select"),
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

  function formatHour(h) {
    var whole = Math.floor(h);
    var mins = Math.round((h - whole) * 60);
    return pad(whole % 24) + ":" + pad(mins);
  }

  function formatDistance(m) {
    return m < 1000 ? m + " m" : (m / 1000).toFixed(1) + " km";
  }

  function hoursText(place) {
    if (place.open === 0 && place.close === 24) { return "Open 24 hours"; }
    return formatHour(place.open) + " to " + formatHour(place.close);
  }

  var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';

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
    state.hour = (new Date().getHours() + 1) % 24;
    for (var h = 0; h <= 23; h++) {
      var opt = document.createElement("option");
      opt.value = h;
      opt.textContent = pad(h) + ":00";
      if (h === state.hour) { opt.selected = true; }
      els.hour.appendChild(opt);
    }
  }

  function setupAreas() {
    Data.areaNames.forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      els.areaList.appendChild(opt);
    });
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
    var covered = Data.isCovered(origin.lat, origin.lng);
    if (covered) {
      setStatus("Searching around " + origin.label + ".", "ok");
    } else {
      setStatus(
        "Your location is outside the sample area. The demo only covers " + Data.coverage.label +
          ", so try entering an Ankara area such as Kizilay.",
        "warn"
      );
    }
    runSearch();
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setStatus("Your browser does not support location. Please enter an area instead.", "warn");
      return;
    }
    els.locateBtn.disabled = true;
    els.locateLabel.textContent = "Locating...";
    setStatus("Waiting for your browser to share your location.");

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        els.locateBtn.disabled = false;
        els.locateLabel.textContent = "Use my location";
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "your location" });
      },
      function (err) {
        els.locateBtn.disabled = false;
        els.locateLabel.textContent = "Use my location";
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

  function useTypedArea() {
    var text = els.areaInput.value.trim();
    if (!text) {
      setStatus("Type an area name first, for example Kizilay.", "warn");
      return Promise.resolve(false);
    }
    setStatus("Looking up " + text + "...");
    return Data.findArea(text).then(function (area) {
      if (!area) {
        setStatus('We do not know "' + text + '" yet. Try: ' + Data.areaNames.join(", ") + ".", "warn");
        return false;
      }
      els.areaInput.value = area.name;
      setOrigin({ lat: area.lat, lng: area.lng, label: area.name });
      return true;
    });
  }

  /* ---------- search and list ---------- */

  function renderLoadingList() {
    els.results.innerHTML =
      '<div class="empty"><div class="skeleton"></div></div>';
  }

  function renderList() {
    els.count.textContent = state.results.length;

    if (!state.origin) {
      els.results.innerHTML = emptyBlock(
        "pin",
        "Pick a starting point",
        "Use your location or enter an area above and we will list the closest places."
      );
      return;
    }

    if (!state.results.length) {
      var outside = !Data.isCovered(state.origin.lat, state.origin.lng);
      els.results.innerHTML = emptyBlock(
        "search",
        "No places match",
        outside
          ? "The sample data only covers " + Data.coverage.label + ". Enter an Ankara area to see results."
          : "Nothing matches that search at this time. Try another time, category or search word."
      );
      return;
    }

    var html = "";
    state.results.forEach(function (p, i) {
      var sel = p.id === state.selectedId ? " selected" : "";
      html +=
        '<button type="button" class="place-item cat-' + esc(p.category) + sel + '" data-id="' + esc(p.id) + '">' +
        '<span class="rank">' + (i + 1) + "</span>" +
        "<span><div class=\"place-name\">" + esc(p.name) + "</div>" +
        '<div class="place-meta">' + esc(p.type) + " &middot; " + esc(p.price) + "</div></span>" +
        '<span class="place-side"><div class="place-dist">' + formatDistance(p.distanceMeters) + "</div>" +
        '<div class="place-rate">' + STAR + p.rating.toFixed(1) + "</div></span>" +
        "</button>";
    });
    els.results.innerHTML = html;
  }

  function runSearch() {
    renderSuggestions();
    if (!state.origin) {
      state.results = [];
      state.selectedId = null;
      renderList();
      renderDetail();
      return;
    }

    var token = ++searchToken;
    renderLoadingList();

    Data.searchPlaces({
      origin: state.origin,
      category: state.category,
      query: state.query,
      hour: state.hour
    }).then(function (list) {
      if (token !== searchToken) { return; }
      state.results = list;
      var stillThere = list.some(function (p) { return p.id === state.selectedId; });
      if (!stillThere) { state.selectedId = list.length ? list[0].id : null; }
      renderList();
      renderDetail();
    });
  }

  /* ---------- detail ---------- */

  function selectedPlace() {
    for (var i = 0; i < state.results.length; i++) {
      if (state.results[i].id === state.selectedId) { return state.results[i]; }
    }
    return null;
  }

  function renderDetail() {
    var place = selectedPlace();
    var token = ++detailToken;

    if (!place) {
      els.detail.className = "panel detail-panel";
      els.detail.innerHTML = state.origin && !state.results.length
        ? emptyBlock("search", "Nothing to show", "There is no place to show details for. Change your search to see more.")
        : emptyBlock("pin", "Select a place", "Choose a place on the left to see its rating, walking time and the weather.");
      return;
    }

    els.detail.className = "panel detail-panel cat-" + place.category;

    var skeleton = '<span class="skeleton"></span>';
    els.detail.innerHTML =
      '<div class="detail-top">' +
      '<span class="tag">' + esc(CATEGORY_LABEL[place.category]) + "</span>" +
      '<span class="tag tag-soft">' + esc(place.type) + "</span>" +
      '<h2 class="detail-name">' + esc(place.name) + "</h2>" +
      '<p class="detail-address">' + esc(place.address) + "</p></div>" +
      '<div class="detail-body">' +
      '<div class="stat-grid">' +
      '<div class="stat"><div class="stat-label">Rating</div><div class="stat-value">' + STAR + place.rating.toFixed(1) + "</div>" +
      '<div class="stat-sub">' + place.reviews.toLocaleString("en-US") + " reviews</div></div>" +
      '<div class="stat"><div class="stat-label">Walking time</div><div class="stat-value" id="d-walk">' + skeleton + "</div>" +
      '<div class="stat-sub" id="d-walk-sub">&nbsp;</div></div>' +
      '<div class="stat"><div class="stat-label">Weather at ' + pad(state.hour) + ':00</div><div class="stat-value" id="d-weather">' + skeleton + "</div>" +
      '<div class="stat-sub" id="d-weather-sub">&nbsp;</div></div>' +
      "</div>" +
      '<p class="detail-text">' + esc(place.description) + "</p>" +
      '<ul class="info-list">' +
      "<li><span>Opening hours</span><span>" + esc(hoursText(place)) + "</span></li>" +
      "<li><span>Price</span><span>" + esc(place.price) + "</span></li>" +
      "<li><span>Straight-line distance</span><span>" + formatDistance(place.distanceMeters) + "</span></li>" +
      '<li><span>Route</span><span id="d-via">-</span></li>' +
      "</ul></div>";

    Promise.all([Data.getRoute(state.origin, place), Data.getWeather(state.hour)]).then(function (res) {
      if (token !== detailToken) { return; }
      var route = res[0];
      var weather = res[1];

      document.getElementById("d-walk").textContent = route.durationMinutes + " min";
      document.getElementById("d-walk-sub").textContent = formatDistance(route.distanceMeters) + " on foot";
      document.getElementById("d-via").textContent = route.via;

      document.getElementById("d-weather").innerHTML = weatherIcon(weather.condition) + weather.tempC + "°C";
      document.getElementById("d-weather-sub").textContent =
        Data.conditionLabel[weather.condition] + ", rain " + weather.rainChance + "%, wind " + weather.windKmh + " km/h";
    });
  }

  /* ---------- events ---------- */

  function readForm() {
    state.category = els.form.elements.category.value;
    state.hour = parseInt(els.hour.value, 10);
    state.query = els.query.value.trim();
  }

  els.locateBtn.addEventListener("click", useMyLocation);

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
    if (!state.origin && els.areaInput.value.trim()) {
      useTypedArea();
      return;
    }
    if (!state.origin) {
      setStatus("Choose a location first: use your location or enter an area.", "warn");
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
    if (!item) { return; }
    state.selectedId = item.getAttribute("data-id");
    renderList();
    renderDetail();
  });

  /* ---------- start ---------- */

  setupHours();
  setupAreas();
  readForm();
  renderSuggestions();
  renderList();
  renderDetail();
})();
