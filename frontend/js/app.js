/* Nearby places page. */
(function () {
  "use strict";

  var Data = window.TourData;

  var I18N = {
    en: {
      pageTitle: "Local Tour Guide - Find places nearby",
      heroTitle: "Find the right place, right now.",
      heroSub: "Tell us where you are, what you feel like doing and when. We will show what is closest, how long the walk is and what the weather will be like.",
      whereLabel: "Where are you?",
      useMyLocation: "Use my location",
      locating: "Locating...",
      pickOnMap: "Pick on map",
      orDivider: "or enter an area",
      areaPlaceholder: "Kızılay, Ankara",
      setArea: "Set area",
      catLabel: "What do you want to do?",
      categories: { eat: "Eat", shop: "Shop", visit: "Visit" },
      suggestions: {
        eat: ["Cafe", "Kebab", "Bakery", "Dessert", "Tea"],
        shop: ["Bookstore", "Souvenirs", "Vintage", "Music"],
        visit: ["Museum", "Park", "History", "Viewpoint"]
      },
      tryLabel: "Try:",
      hourLabel: "When?",
      dayAria: "Day",
      hourAria: "Hour",
      today: "Today",
      tomorrow: "Tomorrow",
      localTime: "Local time",
      queryLabel: "Looking for something specific?",
      queryPlaceholder: "Cafe, bookstore, museum...",
      searchBtn: "Search",
      radiusLabel: "Search radius",
      sortLabel: "Sort by",
      sortOptions: { distance: "Closest", rating: "Top rated" },
      modeLabel: "Getting there",
      modes: { walk: "Walk", bicycle: "Bike", drive: "Drive" },
      resultsTitle: { distance: "Closest matches", rating: "Top rated matches" },
      mapTitle: "Choose a starting point",
      mapLink: "Open Google Maps in a new tab",
      mapCoordsLabel: "Latitude, longitude (or Google Maps link)",
      cancel: "Cancel",
      useLocation: "Use this location",
      searchingAround: function (label) { return "Searching around " + label + "."; },
      mapPointLabel: "the selected point on the map",
      yourLocationLabel: "your location",
      geoUnsupported: "Your browser does not support location. Please enter an area instead.",
      geoWaiting: "Waiting for your browser to share your location.",
      geoError: "We could not get your location. Please enter an area instead.",
      geoDenied: "Location permission was denied. Allow it in your browser, or enter an area instead.",
      geoUnavailable: "Your position is not available right now. Please enter an area instead.",
      geoTimeout: "Finding your location took too long. Check location services and try again, or enter an area instead.",
      enterAreaPrompt: "Enter an area, for example Kızılay, Ankara.",
      lookingUp: function (text) { return "Looking up " + text + "..."; },
      areaNotFound: function (text) { return 'No location found for "' + text + '". Try adding a city name.'; },
      areaError: function (msg) { return "Could not look up the area. " + msg; },
      chooseStartWarn: "Choose a starting point with your location, the map or an area name.",
      searchingTitle: "Searching nearby",
      searchingText: "Looking for places that match your filters.",
      pickStartTitle: "Pick a starting point",
      pickStartText: "Use your location, pick on the map or enter an area to see nearby places.",
      noMatchTitle: "No places match",
      noMatchText: "Try another search term, time or area.",
      loadErrorTitle: "Could not load places",
      loadErrorText: "Check your connection and try searching again.",
      focusedTitle: "Selected place",
      selectPlaceTitle: "Select a place",
      selectPlacePending: "Details will appear when matches are ready.",
      selectPlaceRetry: "Run the search again to see details.",
      selectPlacePrompt: "Choose a place on the left to see its rating, walking time and the weather.",
      nothingToShowTitle: "Nothing to show",
      nothingToShowText: "There is no place to show details for. Change your search to see more.",
      addressUnavailable: "Address unavailable",
      unrated: "Unrated",
      ratingLabel: "Rating",
      reviewsCount: function (n) { return n.toLocaleString("en-US") + " reviews"; },
      reviewCountUnavailable: "Review count unavailable",
      travelTimeLabel: { walk: "Walking time", bicycle: "Cycling time", drive: "Driving time" },
      weatherAtLabel: function (hh) { return "Weather at " + hh + ":00"; },
      atSelectedTime: "At the selected time",
      open: "Open",
      closed: "Closed",
      hoursUnavailable: "Hours unavailable",
      straightLineDistance: "Straight-line distance",
      regularHours: "Regular opening hours",
      priceLabel: "Price",
      priceLevels: ["Free", "Inexpensive", "Moderate", "Expensive", "Very expensive"],
      phoneLabel: "Phone",
      websiteLabel: "Website",
      photoBy: function (name) { return "Photo: " + name; },
      photoAlt: function (place, n) { return place + ", photo " + n; },
      reviewsHeading: function (n) { return "Recent reviews (" + n + ")"; },
      anonymousReviewer: "Google user",
      directionsBtn: {
        walk: "Open walking directions in Google Maps",
        bicycle: "Open cycling directions in Google Maps",
        drive: "Open driving directions in Google Maps"
      },
      visitedBtn: "Mark as visited",
      visitedLabel: "Visited",
      visitedReset: "Reset",
      visitedHiddenCount: function (n) {
        return n === 1 ? "1 visited place hidden this session" : n + " visited places hidden this session";
      },
      allVisitedTitle: "You've visited all matches",
      allVisitedText: "Reset visited places for this session or try another filter to see more.",
      chatPickedBanner: "Selected from Gemini chat",
      pickOriginForTravel: "Set a starting point for travel time",
      favoritesToggle: function (n) { return "Saved (" + n + ")"; },
      favoritesTitle: "Saved places",
      favoritesEmpty: "No saved places yet. Click Save on any place to keep it here.",
      favoriteAdd: "Save",
      favoriteSaved: "Saved",
      favoriteRemove: "Remove",
      shareBtn: "Share",
      shareCopied: "Link copied!",
      routeAdd: "Add to route",
      routeInList: function (n) { return "In route (#" + n + ")"; },
      routeFull: "Route is full (max 6 stops).",
      itineraryTitle: "My mini route",
      itineraryStartLabel: "Starting point",
      itineraryAddMoreHint: "Add at least one more stop (or set a starting point) to calculate total travel time.",
      itineraryCalculating: "Calculating route…",
      itineraryRouteUnavailable: "Route unavailable for these stops.",
      routeTooLong: "Too far for this travel mode. Try another mode or a closer destination.",
      itineraryTotal: function (mode, mins, dist) {
        var label = { walk: "Total walk", bicycle: "Total ride", drive: "Total drive" }[mode];
        return label + ": " + formatDuration(mins) + " · " + dist;
      },
      itineraryOpenMaps: "Open full route in Google Maps",
      itineraryClear: "Clear route",
      mapOrigin: "Starting point",
      mapLegendPins: "Numbered pins match the results list",
      mapLegendRoute: "Route to the selected place",
      mapLegendItinerary: "Your mini route",
      itineraryMoveUp: "Move up",
      itineraryMoveDown: "Move down",
      geminiBtn: "Get a Gemini tip",
      geminiLoading: "Asking Gemini…",
      geminiUnavailable: "Gemini is unavailable right now. Try again.",
      unavailable: "Unavailable",
      minUnit: "min",
      underMinute: "Under 1 min",
      travelBy: { walk: "on foot", bicycle: "by bike", drive: "by car" },
      precipChance: function (p) { return p + "% chance of precipitation"; },
      windSpeed: function (w) { return "wind " + w + " km/h"; },
      weather: {
        sunny: "Sunny",
        clear: "Clear",
        partly: "Partly cloudy",
        overcast: "Overcast",
        fog: "Fog",
        thunderstorms: "Thunderstorms",
        snow: "Snow",
        drizzle: "Drizzle",
        rain: "Rain"
      }
    },
    tr: {
      pageTitle: "Local Tour Guide - Yakındaki yerleri keşfet",
      heroTitle: "Doğru yeri, tam zamanında bul.",
      heroSub: "Nerede olduğunu, ne yapmak istediğini ve saati seç. En yakın mekânları, yürüyüş süresini ve hava durumunu anında gösterelim.",
      whereLabel: "Neredesin?",
      useMyLocation: "Konumumu kullan",
      locating: "Konum alınıyor...",
      pickOnMap: "Haritadan seç",
      orDivider: "veya bir bölge yaz",
      areaPlaceholder: "Kızılay, Ankara",
      setArea: "Konumu ayarla",
      catLabel: "Ne yapmak istiyorsun?",
      categories: { eat: "Yeme & İçme", shop: "Alışveriş", visit: "Gezi" },
      suggestions: {
        eat: ["Kafe", "Kebap", "Fırın", "Tatlı", "Çay"],
        shop: ["Kitapçı", "Hediyelik", "Antika", "Plak"],
        visit: ["Müze", "Park", "Tarihi Yer", "Seyir Noktası"]
      },
      tryLabel: "Öneriler:",
      hourLabel: "Ne zaman?",
      dayAria: "Gün",
      hourAria: "Saat",
      today: "Bugün",
      tomorrow: "Yarın",
      localTime: "Yerel saat",
      queryLabel: "Özel bir şey mi arıyorsun?",
      queryPlaceholder: "Kafe, kitapçı, müze...",
      searchBtn: "Ara",
      radiusLabel: "Arama yarıçapı",
      sortLabel: "Sıralama",
      sortOptions: { distance: "En yakın", rating: "En yüksek puan" },
      modeLabel: "Ulaşım",
      modes: { walk: "Yürüyüş", bicycle: "Bisiklet", drive: "Araba" },
      resultsTitle: { distance: "En yakın sonuçlar", rating: "En yüksek puanlı sonuçlar" },
      mapTitle: "Başlangıç noktası seç",
      mapLink: "Google Maps'i yeni sekmede aç",
      mapCoordsLabel: "Enlem, boylam (veya Google Maps bağlantısı)",
      cancel: "Vazgeç",
      useLocation: "Bu konumu kullan",
      searchingAround: function (label) { return label + " çevresinde aranıyor."; },
      mapPointLabel: "haritada seçilen nokta",
      yourLocationLabel: "mevcut konumun",
      geoUnsupported: "Tarayıcın konum özelliğini desteklemiyor. Lütfen bir bölge adı yaz.",
      geoWaiting: "Tarayıcıdan konum izni bekleniyor.",
      geoError: "Konumun alınamadı. Lütfen bir bölge adı yaz.",
      geoDenied: "Konum izni reddedildi. Tarayıcıdan izin ver veya bir bölge adı yaz.",
      geoUnavailable: "Konum bilgisi şu an kullanılamıyor. Lütfen bir bölge adı yaz.",
      geoTimeout: "Konum alma süresi doldu. Cihaz konum servislerini kontrol edip tekrar dene veya bölge yaz.",
      enterAreaPrompt: "Bir bölge yaz, örneğin Kızılay, Ankara.",
      lookingUp: function (text) { return text + " aranıyor..."; },
      areaNotFound: function (text) { return '"' + text + '" için konum bulunamadı. Şehir adı eklemeyi dene.'; },
      areaError: function (msg) { return "Bölge sorgulanamadı. " + msg; },
      chooseStartWarn: "Konumunu kullan, haritadan seç veya bir bölge adı gir.",
      searchingTitle: "Yakında aranıyor",
      searchingText: "Filtrelerine uyan mekânlar getiriliyor.",
      pickStartTitle: "Başlangıç noktası seç",
      pickStartText: "Yakındaki yerleri görmek için konumunu kullan, haritadan seç veya bir bölge yaz.",
      noMatchTitle: "Eşleşen mekân yok",
      noMatchText: "Farklı bir arama kelimesi, saat veya bölge dene.",
      loadErrorTitle: "Mekânlar yüklenemedi",
      loadErrorText: "Bağlantını kontrol edip aramayı tekrar dene.",
      focusedTitle: "Seçilen mekân",
      selectPlaceTitle: "Bir mekân seç",
      selectPlacePending: "Sonuçlar hazır olduğunda detaylar burada görünecek.",
      selectPlaceRetry: "Detayları görmek için aramayı tekrar çalıştır.",
      selectPlacePrompt: "Puanı, yürüyüş süresini ve hava durumunu görmek için soldan bir mekân seç.",
      nothingToShowTitle: "Gösterilecek yer yok",
      nothingToShowText: "Detayı gösterilecek mekân bulunamadı. Filtreleri değiştirip tekrar dene.",
      addressUnavailable: "Adres bilgisi yok",
      unrated: "Puansız",
      ratingLabel: "Puan",
      reviewsCount: function (n) { return n.toLocaleString("tr-TR") + " yorum"; },
      reviewCountUnavailable: "Yorum sayısı yok",
      travelTimeLabel: { walk: "Yürüyüş süresi", bicycle: "Bisiklet süresi", drive: "Araç süresi" },
      weatherAtLabel: function (hh) { return hh + ":00 hava durumu"; },
      atSelectedTime: "Seçilen saatte",
      open: "Açık",
      closed: "Kapalı",
      hoursUnavailable: "Saat bilgisi yok",
      straightLineDistance: "Kuş uçuşu mesafe",
      regularHours: "Çalışma saatleri",
      priceLabel: "Fiyat",
      priceLevels: ["Ücretsiz", "Uygun", "Orta", "Pahalı", "Çok pahalı"],
      phoneLabel: "Telefon",
      websiteLabel: "Web sitesi",
      photoBy: function (name) { return "Fotoğraf: " + name; },
      photoAlt: function (place, n) { return place + ", fotoğraf " + n; },
      reviewsHeading: function (n) { return "Son yorumlar (" + n + ")"; },
      anonymousReviewer: "Google kullanıcısı",
      directionsBtn: {
        walk: "Google Maps'te yürüyüş yol tarifini aç",
        bicycle: "Google Maps'te bisiklet yol tarifini aç",
        drive: "Google Maps'te araç yol tarifini aç"
      },
      visitedBtn: "Ziyaret ettim (gizle)",
      visitedLabel: "Ziyaret edildi",
      visitedReset: "Sıfırla",
      visitedHiddenCount: function (n) {
        return "Bu oturumda " + n + " ziyaret edilen yer gizleniyor";
      },
      allVisitedTitle: "Tüm eşleşmeleri ziyaret ettin",
      allVisitedText: "Daha fazla yer görmek için bu oturumdaki ziyaret listesini sıfırla veya filtreleri değiştir.",
      chatPickedBanner: "Gemini sohbetinden seçildi",
      pickOriginForTravel: "Ulaşım süresi için başlangıç noktası seç",
      favoritesToggle: function (n) { return "Favoriler (" + n + ")"; },
      favoritesTitle: "Kaydedilen yerler",
      favoritesEmpty: "Henüz favori mekân yok. Beğendiğin bir mekânda Kaydet'e basarak burada saklayabilirsin.",
      favoriteAdd: "Favorilere ekle",
      favoriteSaved: "Favorilerde",
      favoriteRemove: "Kaldır",
      shareBtn: "Paylaş",
      shareCopied: "Link kopyalandı!",
      routeAdd: "Rotama ekle",
      routeInList: function (n) { return "Rotada (#" + n + ")"; },
      routeFull: "Rota dolu (en fazla 6 durak).",
      itineraryTitle: "Mini gezi rotam",
      itineraryStartLabel: "Başlangıç noktası",
      itineraryAddMoreHint: "Toplam ulaşım süresini görmek için bir durak daha ekle (veya başlangıç noktası seç).",
      itineraryCalculating: "Rota hesaplanıyor…",
      itineraryRouteUnavailable: "Bu duraklar arasında rota hesaplanamadı.",
      routeTooLong: "Mesafe bu ulaşım modu için çok uzun. Başka bir ulaşım modu veya daha yakın bir yer seç.",
      itineraryTotal: function (mode, mins, dist) {
        var label = { walk: "Toplam yürüyüş", bicycle: "Toplam bisiklet", drive: "Toplam araç" }[mode];
        return label + ": " + formatDuration(mins) + " · " + dist;
      },
      itineraryOpenMaps: "Tüm rotayı Google Maps'te aç",
      itineraryClear: "Rotayı temizle",
      mapOrigin: "Başlangıç noktası",
      mapLegendPins: "Numaralı pinler sonuç listesiyle aynı",
      mapLegendRoute: "Seçili yere giden rota",
      mapLegendItinerary: "Mini gezi rotan",
      itineraryMoveUp: "Yukarı taşı",
      itineraryMoveDown: "Aşağı taşı",
      geminiBtn: "Gemini önerisi al",
      geminiLoading: "Gemini'ye soruluyor…",
      geminiUnavailable: "Gemini şu an yanıt veremiyor. Tekrar dene.",
      unavailable: "Bilgi yok",
      minUnit: "dk",
      underMinute: "1 dk’dan az",
      travelBy: { walk: "yürüyerek", bicycle: "bisikletle", drive: "arabayla" },
      precipChance: function (p) { return "%" + p + " yağış olasılığı"; },
      windSpeed: function (w) { return "rüzgâr " + w + " km/sa"; },
      weather: {
        sunny: "Güneşli",
        clear: "Açık",
        partly: "Parçalı bulutlu",
        overcast: "Kapalı",
        fog: "Sisli",
        thunderstorms: "Fırtına",
        snow: "Karlı",
        drizzle: "Çiseleme",
        rain: "Yağmurlu"
      }
    }
  };

  function getSavedLang() {
    try {
      var saved = window.localStorage.getItem("ltg_lang");
      if (saved === "tr" || saved === "en") return saved;
    } catch {
      // ignore storage errors
    }
    return "en";
  }

  var VISITED_STORAGE_KEY = "ltg_visited_places";
  var FAVORITES_STORAGE_KEY = "ltg_favorites";
  var ITINERARY_STORAGE_KEY = "ltg_itinerary";
  var MAX_ITINERARY_STOPS = 6;

  function loadJson(storage, key, fallback) {
    try {
      var raw = storage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === typeof fallback ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage errors
    }
  }

  function loadVisitedMap() {
    var parsed = loadJson(window.sessionStorage, VISITED_STORAGE_KEY, {});
    return Array.isArray(parsed) ? {} : parsed;
  }

  function saveVisitedMap(map) {
    saveJson(window.sessionStorage, VISITED_STORAGE_KEY, map);
  }

  function loadFavoritesMap() {
    var parsed = loadJson(window.localStorage, FAVORITES_STORAGE_KEY, {});
    return Array.isArray(parsed) ? {} : parsed;
  }

  function saveFavoritesMap(map) {
    saveJson(window.localStorage, FAVORITES_STORAGE_KEY, map);
  }

  function loadItineraryList() {
    var parsed = loadJson(window.sessionStorage, ITINERARY_STORAGE_KEY, []);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(function (item) {
      return item && item.place_id && item.name && item.location &&
        Number.isFinite(item.location.latitude) && Number.isFinite(item.location.longitude);
    }).slice(0, MAX_ITINERARY_STOPS);
  }

  function saveItineraryList(list) {
    saveJson(window.sessionStorage, ITINERARY_STORAGE_KEY, list);
  }

  var state = {
    lang: getSavedLang(),
    origin: null,
    category: "eat",
    hour: 12,
    date: "",
    at: "",
    query: "",
    radius: 6000,
    sort: "distance",
    mode: "walk",
    results: [],
    selectedId: null,
    focused: false,
    visited: loadVisitedMap(),
    hiddenByVisited: 0,
    favorites: loadFavoritesMap(),
    favoritesOpen: false,
    itinerary: loadItineraryList(),
    itineraryRoute: null,
    itineraryTooLong: false,
    itineraryLoading: false
  };

  var locationRequest;
  var recommendationRequest;
  var reverseRequest;
  var searchRequest;
  var detailRequest;
  var itineraryRequest;
  var shareTimer;

  var els = {
    form: document.getElementById("search-form"),
    locateBtn: document.getElementById("locate-btn"),
    locateLabel: document.getElementById("locate-label"),
    mapBtn: document.getElementById("map-btn"),
    areaInput: document.getElementById("area-input"),
    areaBtn: document.getElementById("area-btn"),
    status: document.getElementById("location-status"),
    date: document.getElementById("date-select"),
    hour: document.getElementById("hour-select"),
    radius: document.getElementById("radius-select"),
    sort: document.getElementById("sort-select"),
    mode: document.getElementById("mode-select"),
    visitTime: document.getElementById("visit-time"),
    query: document.getElementById("query-input"),
    suggestions: document.getElementById("suggestions"),
    favoritesToggleBtn: document.getElementById("favorites-toggle-btn"),
    favoritesToggleLabel: document.getElementById("favorites-toggle-label"),
    favoritesPanel: document.getElementById("favorites-panel"),
    shareBtn: document.getElementById("share-link-btn"),
    shareLabel: document.getElementById("share-link-label"),
    itineraryPanel: document.getElementById("itinerary-panel"),
    visitedBar: document.getElementById("visited-bar"),
    mapPanel: document.getElementById("results-map-panel"),
    mapContainer: document.getElementById("results-map"),
    mapLegend: document.getElementById("results-map-legend"),
    results: document.getElementById("results"),
    count: document.getElementById("result-count"),
    detail: document.getElementById("detail"),
    langButtons: document.querySelectorAll(".lang-btn")
  };

  function msg() {
    return I18N[state.lang] || I18N.en;
  }

  /* ---------- small helpers ---------- */

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  var browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  var visitZone = browserZone;
  var dateChosen = false;
  var hourChosen = false;

  function validZone(zone) {
    if (!zone) return null;
    try {
      new Intl.DateTimeFormat("en", { timeZone: zone });
      return zone;
    } catch {
      return null;
    }
  }

  // Keep explicit wall-clock choices. Defaults follow the destination, even across midnight.
  function useVisitZone(zone) {
    var next = validZone(zone) || browserZone;
    if (next === visitZone) return;
    var dayIndex = visitDates().indexOf(state.date);
    visitZone = next;
    if (!hourChosen) {
      state.hour = (localTime().hour + 1) % 24;
      els.hour.value = String(state.hour);
    }
    var dates = visitDates();
    if (!dateChosen && !hourChosen) state.date = defaultDate();
    else if (!dates.includes(state.date)) state.date = dates[Math.max(dayIndex, 0)];
  }

  function localTime() {
    var clock = new Intl.DateTimeFormat("en-CA", {
      timeZone: visitZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23"
    });
    return Object.fromEntries(clock.formatToParts(new Date()).map(function (part) {
      return [part.type, Number(part.value)];
    }));
  }

  var RADIUS_OPTIONS = [1000, 2000, 4000, 6000, 10000];
  var SORT_OPTIONS = ["distance", "rating"];
  var TRAVEL_MODES = { walk: "walking", bicycle: "bicycling", drive: "driving" };

  /* The next 7 days (today first) as YYYY-MM-DD in local time. */
  function visitDates() {
    var now = localTime();
    var dates = [];
    for (var i = 0; i < 7; i++) {
      dates.push(new Date(Date.UTC(now.year, now.month - 1, now.day + i)).toISOString().slice(0, 10));
    }
    return dates;
  }

  /* Before a date is chosen, an hour that has already passed today means tomorrow. */
  function defaultDate() {
    var dates = visitDates();
    return state.hour < localTime().hour ? dates[1] : dates[0];
  }

  function formatDay(isoDate, style) {
    var parts = isoDate.split("-").map(Number);
    var day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return day.toLocaleDateString(state.lang === "tr" ? "tr-TR" : "en-GB", {
      timeZone: "UTC",
      weekday: style,
      day: "numeric",
      month: style
    });
  }

  function renderDateOptions() {
    var dates = visitDates();
    if (dates.indexOf(state.date) === -1) { state.date = dates[0]; }
    els.date.innerHTML = "";
    dates.forEach(function (isoDate, i) {
      var opt = document.createElement("option");
      opt.value = isoDate;
      opt.textContent = i === 0 ? msg().today : i === 1 ? msg().tomorrow : formatDay(isoDate, "short");
      opt.selected = isoDate === state.date;
      els.date.appendChild(opt);
    });
  }

  function updateVisitTime() {
    renderDateOptions();
    state.at = state.date + "T" + pad(state.hour) + ":00";
    els.visitTime.textContent = formatDay(state.date, "long") + " · " + msg().localTime + " (" + visitZone + ")";
  }

  function formatDistance(m) {
    if (!Number.isFinite(m)) return "—";
    return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1) + " km";
  }

  function formatDuration(minutes) {
    if (!Number.isFinite(minutes)) return msg().unavailable;
    if (minutes > 0 && minutes < 1) return msg().underMinute;
    return Math.round(minutes) + " " + msg().minUnit;
  }

  function openingStatus(openAt) {
    if (openAt === true) return msg().open;
    if (openAt === false) return msg().closed;
    return msg().hoursUnavailable;
  }

  var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';

  function ratingText(rating) {
    return Number.isFinite(rating) ? STAR + rating.toFixed(1) : msg().unrated;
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
    var w = msg().weather;
    if (!Number.isFinite(code)) { return [null, ""]; }
    if (code === 0) { return daylight ? ["sunny", w.sunny] : ["clear", w.clear]; }
    if (code < 3) { return ["partly", w.partly]; }
    if (code === 3) { return ["cloudy", w.overcast]; }
    if (code === 45 || code === 48) { return ["cloudy", w.fog]; }
    if (code >= 95) { return ["rain", w.thunderstorms]; }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) { return ["cloudy", w.snow]; }
    return ["rain", code < 60 ? w.drizzle : w.rain];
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

  function directionsUrl(origin, destination) {
    var url = new URL("https://www.google.com/maps/dir/");
    var params = {
      api: "1",
      destination: destination.latitude + "," + destination.longitude,
      travelmode: TRAVEL_MODES[state.mode]
    };
    if (origin && Number.isFinite(origin.latitude) && Number.isFinite(origin.longitude)) {
      params.origin = origin.latitude + "," + origin.longitude;
    }
    url.search = new URLSearchParams(params);
    return url.href;
  }

  /* ---------- language ---------- */

  function applyStaticCopy() {
    var m = msg();
    document.documentElement.lang = state.lang;
    document.title = m.pageTitle;
    document.getElementById("hero-title").textContent = m.heroTitle;
    document.getElementById("hero-sub").textContent = m.heroSub;
    document.getElementById("where-label").textContent = m.whereLabel;
    if (!els.locateBtn.disabled) {
      els.locateLabel.textContent = m.useMyLocation;
    }
    els.mapBtn.textContent = m.pickOnMap;
    document.getElementById("or-divider-text").textContent = m.orDivider;
    els.areaInput.placeholder = m.areaPlaceholder;
    els.areaBtn.textContent = m.setArea;
    document.getElementById("cat-label").textContent = m.catLabel;
    document.getElementById("cat-eat-label").textContent = m.categories.eat;
    document.getElementById("cat-shop-label").textContent = m.categories.shop;
    document.getElementById("cat-visit-label").textContent = m.categories.visit;
    document.getElementById("hour-label").textContent = m.hourLabel;
    els.date.setAttribute("aria-label", m.dayAria);
    els.hour.setAttribute("aria-label", m.hourAria);
    document.getElementById("query-label").textContent = m.queryLabel;
    els.query.placeholder = m.queryPlaceholder;
    document.getElementById("search-btn").textContent = m.searchBtn;
    document.getElementById("radius-label").textContent = m.radiusLabel;
    document.getElementById("sort-label").textContent = m.sortLabel;
    document.getElementById("mode-label").textContent = m.modeLabel;
    Array.prototype.forEach.call(els.sort.options, function (opt) {
      opt.textContent = m.sortOptions[opt.value];
    });
    Array.prototype.forEach.call(els.mode.options, function (opt) {
      opt.textContent = m.modes[opt.value];
    });
    updateResultsTitle();
    document.getElementById("map-title").textContent = m.mapTitle;
    document.getElementById("map-link").textContent = m.mapLink;
    document.getElementById("map-coordinates-label").textContent = m.mapCoordsLabel;
    document.getElementById("map-cancel").textContent = m.cancel;
    document.getElementById("map-apply").textContent = m.useLocation;

    els.langButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-lang") === state.lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (window.TourMap?.setLanguage) {
      window.TourMap.setLanguage(state.lang);
    }
    if (window.TourChat?.setLanguage) {
      window.TourChat.setLanguage(state.lang);
    }
    updateFavoritesToggle();
    if (!shareTimer) {
      els.shareLabel.textContent = m.shareBtn;
    }
    renderFavorites();
    renderItinerary();
  }

  function setLanguage(lang) {
    if (!I18N[lang] || lang === state.lang) return;
    state.lang = lang;
    try { window.localStorage.setItem("ltg_lang", lang); } catch { /* ignore */ }
    applyStaticCopy();
    if (state.origin) {
      var label = state.origin.resolvedLabel || state.origin.area || (
        state.origin.source === "gps" ? msg().yourLocationLabel : msg().mapPointLabel
      );
      setStatus(msg().searchingAround(label), "ok");
    }
    runSearch({ focusId: state.focused ? state.selectedId : null });
  }

  /* ---------- shareable URL ---------- */

  function syncUrlFromState() {
    try {
      var params = new URLSearchParams();
      params.set("lang", state.lang);
      params.set("cat", state.category);
      params.set("date", state.date);
      if (state.origin || state.focused) params.set("tz", visitZone);
      params.set("hour", String(state.hour));
      params.set("radius", String(state.radius));
      params.set("sort", state.sort);
      params.set("mode", state.mode);
      if (state.query) params.set("q", state.query);
      if (state.origin && Number.isFinite(state.origin.latitude) && Number.isFinite(state.origin.longitude)) {
        if (state.origin.timezone && state.origin.timezone !== visitZone) {
          params.set("originTz", state.origin.timezone);
        }
        params.set("lat", state.origin.latitude.toFixed(5));
        params.set("lon", state.origin.longitude.toFixed(5));
        var label = state.origin.area || state.origin.resolvedLabel || state.origin.label;
        if (label) params.set("area", label);
      }
      if (state.selectedId) {
        params.set("place", state.selectedId);
        if (state.focused) params.set("focus", "1");
      }
      var queryString = params.toString();
      var nextUrl = window.location.pathname + (queryString ? "?" + queryString : "");
      window.history.replaceState(null, "", nextUrl);
    } catch {
      // ignore history errors
    }
  }

  function restoreStateFromUrl() {
    var params = new URLSearchParams(window.location.search);
    var sharedZone = validZone(params.get("tz"));
    if (sharedZone) useVisitZone(sharedZone);
    var urlLang = params.get("lang");
    if (urlLang === "tr" || urlLang === "en") {
      state.lang = urlLang;
    }
    var urlCat = params.get("cat");
    if (urlCat === "eat" || urlCat === "shop" || urlCat === "visit") {
      var radio = document.getElementById("cat-" + urlCat);
      if (radio) radio.checked = true;
      state.category = urlCat;
    }
    var urlHour = Number(params.get("hour"));
    if (params.has("hour") && Number.isInteger(urlHour) && urlHour >= 0 && urlHour <= 23) {
      els.hour.value = String(urlHour);
      state.hour = urlHour;
      hourChosen = true;
    }
    var urlDate = params.get("date");
    if (visitDates().indexOf(urlDate) !== -1) {
      state.date = urlDate;
      dateChosen = true;
    }
    var urlRadius = Number(params.get("radius"));
    if (RADIUS_OPTIONS.indexOf(urlRadius) !== -1) {
      els.radius.value = String(urlRadius);
      state.radius = urlRadius;
    }
    var urlSort = params.get("sort");
    if (SORT_OPTIONS.indexOf(urlSort) !== -1) {
      els.sort.value = urlSort;
      state.sort = urlSort;
    }
    var urlMode = params.get("mode");
    if (Object.prototype.hasOwnProperty.call(TRAVEL_MODES, urlMode)) {
      els.mode.value = urlMode;
      state.mode = urlMode;
    }
    var urlQuery = (params.get("q") || "").trim();
    if (urlQuery) {
      els.query.value = urlQuery;
      state.query = urlQuery;
    }
    var urlPlace = (params.get("place") || "").trim();
    if (urlPlace) {
      state.selectedId = urlPlace;
      state.focused = params.get("focus") === "1" || !params.has("lat");
    }
    var lat = Number(params.get("lat"));
    var lon = Number(params.get("lon"));
    if (params.has("lat") && params.has("lon") && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      var area = (params.get("area") || "").trim();
      if (area) els.areaInput.value = area;
      state.origin = {
        latitude: lat,
        longitude: lon,
        source: area ? "area" : "shared",
        timezone: validZone(params.get("originTz")) || sharedZone,
        label: area || (lat.toFixed(4) + ", " + lon.toFixed(4)),
        area: area || undefined,
        resolvedLabel: area || undefined
      };
    }
  }

  async function copyShareLink() {
    syncUrlFromState();
    var href = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(href);
      } else {
        var temp = document.createElement("textarea");
        temp.value = href;
        temp.setAttribute("readonly", "");
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        temp.remove();
      }
      els.shareLabel.textContent = msg().shareCopied;
      clearTimeout(shareTimer);
      shareTimer = setTimeout(function () {
        shareTimer = null;
        els.shareLabel.textContent = msg().shareBtn;
      }, 2200);
    } catch {
      // ignore copy failure
    }
  }

  /* ---------- favorites (localStorage) ---------- */

  function favoriteList() {
    return Object.values(state.favorites).sort(function (a, b) {
      return (b.savedAt || 0) - (a.savedAt || 0);
    });
  }

  function isFavorite(placeId) {
    return Boolean(placeId && state.favorites[placeId]);
  }

  function updateFavoritesToggle() {
    var count = Object.keys(state.favorites).length;
    els.favoritesToggleLabel.textContent = msg().favoritesToggle(count);
    els.favoritesToggleBtn.setAttribute("aria-expanded", String(state.favoritesOpen));
    els.favoritesToggleBtn.classList.toggle("active", state.favoritesOpen);
  }

  function toggleFavorite(place) {
    if (!place || !place.place_id) return;
    if (isFavorite(place.place_id)) {
      delete state.favorites[place.place_id];
    } else {
      state.favorites[place.place_id] = {
        place_id: place.place_id,
        name: place.name,
        address: place.address || null,
        location: place.location,
        type: place.type || null,
        rating: Number.isFinite(place.rating) ? place.rating : null,
        category: place.category || state.category,
        savedAt: Date.now()
      };
    }
    saveFavoritesMap(state.favorites);
    updateFavoritesToggle();
    renderFavorites();
    renderList();
    var favBtn = document.getElementById("d-fav-button");
    if (favBtn && state.selectedId === place.place_id) {
      var saved = isFavorite(place.place_id);
      favBtn.textContent = saved ? "★ " + msg().favoriteSaved : "☆ " + msg().favoriteAdd;
      favBtn.classList.toggle("btn-fav-active", saved);
    }
  }

  async function openSavedOrRoutePlace(place) {
    if (!place || !place.place_id) return;
    if (state.results.some(function (p) { return p.place_id === place.place_id; })) {
      selectPlace(place.place_id);
    } else {
      await runSearch({ focusId: place.place_id });
      if (state.selectedId !== place.place_id) return;
    }
    scrollToDetail();
  }

  function renderFavorites() {
    updateFavoritesToggle();
    if (!state.favoritesOpen) {
      els.favoritesPanel.hidden = true;
      return;
    }
    els.favoritesPanel.hidden = false;
    var items = favoriteList();
    var m = msg();
    if (!items.length) {
      els.favoritesPanel.innerHTML =
        '<div class="subpanel-head"><h2 class="panel-title">' + esc(m.favoritesTitle) + "</h2></div>" +
        '<p class="subpanel-empty">' + esc(m.favoritesEmpty) + "</p>";
      return;
    }
    var cards = items.map(function (fav) {
      var inRoute = itineraryIndex(fav.place_id) !== -1;
      return (
        '<div class="fav-card" data-id="' + esc(fav.place_id) + '">' +
        '<button type="button" class="fav-open">' +
        '<span class="fav-name">' + esc(fav.name) + "</span>" +
        '<span class="fav-meta">' + esc(fav.type || m.categories[fav.category] || "") +
        (Number.isFinite(fav.rating) ? " · ★ " + fav.rating.toFixed(1) : "") + "</span>" +
        "</button>" +
        '<div class="fav-card-actions">' +
        '<button type="button" class="fav-mini-btn fav-route-btn" title="' + esc(m.routeAdd) + '">' +
        (inRoute ? "✓" : "+") + "</button>" +
        '<button type="button" class="fav-mini-btn fav-remove-btn" title="' + esc(m.favoriteRemove) + '">✕</button>' +
        "</div>" +
        "</div>"
      );
    }).join("");
    els.favoritesPanel.innerHTML =
      '<div class="subpanel-head"><h2 class="panel-title">' + esc(m.favoritesTitle) + "</h2>" +
      '<span class="count-pill">' + items.length + "</span></div>" +
      '<div class="fav-grid">' + cards + "</div>";
  }

  /* ---------- multi-stop itinerary ---------- */

  function itineraryIndex(placeId) {
    return state.itinerary.findIndex(function (stop) { return stop.place_id === placeId; });
  }

  function multiStopDirectionsUrl(origin, stops) {
    if (!stops.length) return "https://www.google.com/maps/";
    var url = new URL("https://www.google.com/maps/dir/");
    var params = { api: "1", travelmode: TRAVEL_MODES[state.mode] };
    var points = [];
    if (origin && Number.isFinite(origin.latitude) && Number.isFinite(origin.longitude)) {
      points.push(origin);
    }
    stops.forEach(function (stop) { points.push(stop.location); });
    if (points.length === 1) {
      params.destination = points[0].latitude + "," + points[0].longitude;
    } else {
      params.origin = points[0].latitude + "," + points[0].longitude;
      var last = points[points.length - 1];
      params.destination = last.latitude + "," + last.longitude;
      if (points.length > 2) {
        params.waypoints = points.slice(1, -1).map(function (pt) {
          return pt.latitude + "," + pt.longitude;
        }).join("|");
      }
    }
    url.search = new URLSearchParams(params);
    return url.href;
  }

  async function refreshItineraryRoute() {
    itineraryRequest?.abort();
    state.itineraryRoute = null;
    state.itineraryTooLong = false;
    var waypoints = [];
    if (state.origin && Number.isFinite(state.origin.latitude) && Number.isFinite(state.origin.longitude)) {
      waypoints.push(state.origin);
    }
    state.itinerary.forEach(function (stop) { waypoints.push(stop.location); });

    if (waypoints.length < 2) {
      state.itineraryLoading = false;
      renderItinerary();
      return;
    }

    var req = new AbortController();
    itineraryRequest = req;
    state.itineraryLoading = true;
    renderItinerary();

    try {
      var data = await Data.getItineraryRoute(waypoints, state.mode, req.signal);
      if (req.signal.aborted) return;
      state.itineraryRoute = data;
    } catch (error) {
      if (req.signal.aborted) return;
      state.itineraryTooLong = error.code === "route_too_long";
    } finally {
      if (!req.signal.aborted) {
        state.itineraryLoading = false;
        renderItinerary();
      }
    }
  }

  function syncItineraryButton(placeId) {
    var btn = document.getElementById("d-itinerary-button");
    if (!btn || state.selectedId !== placeId) return;
    var idx = itineraryIndex(placeId);
    btn.textContent = idx !== -1 ? msg().routeInList(idx + 1) : msg().routeAdd;
    btn.classList.toggle("btn-route-active", idx !== -1);
  }

  function toggleItineraryStop(place) {
    if (!place || !place.place_id || !place.location) return;
    var idx = itineraryIndex(place.place_id);
    if (idx !== -1) {
      state.itinerary.splice(idx, 1);
    } else {
      if (state.itinerary.length >= MAX_ITINERARY_STOPS) {
        setStatus(msg().routeFull, "warn");
        return;
      }
      state.itinerary.push({
        place_id: place.place_id,
        name: place.name,
        address: place.address || null,
        location: place.location,
        type: place.type || null,
        rating: Number.isFinite(place.rating) ? place.rating : null,
        category: place.category || state.category
      });
    }
    saveItineraryList(state.itinerary);
    if (state.selectedId) syncItineraryButton(state.selectedId);
    renderFavorites();
    refreshItineraryRoute();
  }

  function moveItineraryStop(index, delta) {
    var target = index + delta;
    if (target < 0 || target >= state.itinerary.length) return;
    var item = state.itinerary.splice(index, 1)[0];
    state.itinerary.splice(target, 0, item);
    saveItineraryList(state.itinerary);
    if (state.selectedId) syncItineraryButton(state.selectedId);
    refreshItineraryRoute();
  }

  function clearItinerary() {
    itineraryRequest?.abort();
    state.itinerary = [];
    state.itineraryRoute = null;
    state.itineraryLoading = false;
    saveItineraryList(state.itinerary);
    if (state.selectedId) syncItineraryButton(state.selectedId);
    renderFavorites();
    renderItinerary();
  }

  function renderItinerary() {
    if (mapReady) {
      window.ResultsMap.setItineraryRoute(state.itineraryRoute?.geometry || null);
      renderMapLegend();
    }
    if (!state.itinerary.length) {
      els.itineraryPanel.hidden = true;
      els.itineraryPanel.innerHTML = "";
      return;
    }
    els.itineraryPanel.hidden = false;
    var m = msg();
    var hasOrigin = Boolean(state.origin);
    var legs = state.itineraryRoute?.legs || [];
    var totalSummary = "";
    if (state.itineraryLoading) {
      totalSummary = '<span class="itinerary-summary">' + esc(m.itineraryCalculating) + "</span>";
    } else if (state.itineraryRoute) {
      totalSummary = '<span class="itinerary-summary ok">' +
        esc(m.itineraryTotal(
          state.mode,
          state.itineraryRoute.total_duration_minutes,
          formatDistance(state.itineraryRoute.total_distance_meters)
        )) + "</span>";
    } else if ((hasOrigin ? 1 : 0) + state.itinerary.length < 2) {
      totalSummary = '<span class="itinerary-summary">' + esc(m.itineraryAddMoreHint) + "</span>";
    } else {
      totalSummary = '<span class="itinerary-summary">' +
        esc(state.itineraryTooLong ? m.routeTooLong : m.itineraryRouteUnavailable) + "</span>";
    }

    var rows = "";
    if (hasOrigin) {
      var originName = state.origin.resolvedLabel || state.origin.label || m.itineraryStartLabel;
      rows +=
        '<li class="itinerary-stop origin-stop">' +
        '<span class="stop-badge origin">●</span>' +
        '<span class="stop-title">' + esc(m.itineraryStartLabel) + ": " + esc(originName) + "</span>" +
        "</li>";
    }

    state.itinerary.forEach(function (stop, i) {
      var legIndex = hasOrigin ? i : i - 1;
      if (legIndex >= 0 && legs[legIndex]) {
        var leg = legs[legIndex];
        rows +=
          '<li class="itinerary-leg" aria-hidden="true">↓ ' +
          esc(formatDuration(leg.duration_minutes)) + " · " +
          formatDistance(leg.distance_meters) +
          "</li>";
      }
      rows +=
        '<li class="itinerary-stop" data-index="' + i + '" data-id="' + esc(stop.place_id) + '">' +
        '<span class="stop-badge cat-' + esc(stop.category || state.category) + '">' + (i + 1) + "</span>" +
        '<button type="button" class="stop-open">' +
        '<span class="stop-title">' + esc(stop.name) + "</span>" +
        (stop.type ? '<span class="stop-sub">' + esc(stop.type) + "</span>" : "") +
        "</button>" +
        '<div class="stop-controls">' +
        '<button type="button" class="fav-mini-btn stop-up" title="' + esc(m.itineraryMoveUp) + '"' + (i === 0 ? " disabled" : "") + ">↑</button>" +
        '<button type="button" class="fav-mini-btn stop-down" title="' + esc(m.itineraryMoveDown) + '"' + (i === state.itinerary.length - 1 ? " disabled" : "") + ">↓</button>" +
        '<button type="button" class="fav-mini-btn stop-remove" title="' + esc(m.favoriteRemove) + '">✕</button>' +
        "</div>" +
        "</li>";
    });

    var mapsHref = multiStopDirectionsUrl(state.origin, state.itinerary);
    els.itineraryPanel.innerHTML =
      '<div class="subpanel-head">' +
      '<div><h2 class="panel-title">' + esc(m.itineraryTitle) + "</h2>" + totalSummary + "</div>" +
      '<div class="itinerary-head-actions">' +
      '<a class="btn btn-sm btn-accent" href="' + esc(mapsHref) + '" target="_blank" rel="noopener">' + esc(m.itineraryOpenMaps) + "</a>" +
      '<button type="button" id="itinerary-clear-btn" class="btn btn-sm btn-outline-dark">' + esc(m.itineraryClear) + "</button>" +
      "</div>" +
      "</div>" +
      '<ol class="itinerary-stops">' + rows + "</ol>";
  }

  /* ---------- setup ---------- */

  function setupHours() {
    state.hour = (localTime().hour + 1) % 24;
    for (var h = 0; h <= 23; h++) {
      var opt = document.createElement("option");
      opt.value = h;
      opt.textContent = pad(h) + ":00";
      if (h === state.hour) { opt.selected = true; }
      els.hour.appendChild(opt);
    }
  }

  function renderSuggestions() {
    var list = msg().suggestions[state.category] || [];
    var html = '<span class="chips-label">' + esc(msg().tryLabel) + "</span>";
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

  function enrichOriginLabel(origin) {
    reverseRequest?.abort();
    var req = new AbortController();
    reverseRequest = req;
    origin.lookup = Data.reverseArea(origin, state.lang, req.signal).then(function (info) {
      if (req.signal.aborted || !info || state.origin !== origin) return;
      origin.timezone = validZone(info.timezone);
      var label = info.label;
      if (!label) return;
      origin.resolvedLabel = label;
      origin.label = label;
      setStatus(msg().searchingAround(label), "ok");
      syncUrlFromState();
      if (state.itinerary.length) renderItinerary();
    });
  }

  function setOrigin(origin, shouldReverse) {
    reverseRequest?.abort();
    state.origin = origin;
    if (origin) setStatus(msg().searchingAround(origin.label), "ok");
    if (shouldReverse) {
      enrichOriginLabel(origin);
    }
    readForm();
    if (state.itinerary.length) refreshItineraryRoute();
    runSearch();
  }

  function resetLocateButton() {
    els.locateBtn.disabled = false;
    els.locateLabel.textContent = msg().useMyLocation;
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
    setOrigin({ ...point, source: "map", label: msg().mapPointLabel }, true);
  }

  function finishLocationRequest(request) {
    if (request.signal.aborted) { return false; }
    locationRequest = null;
    resetLocateButton();
    return true;
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setStatus(msg().geoUnsupported, "warn");
      return;
    }
    var request = beginLocationRequest();
    els.locateBtn.disabled = true;
    els.locateLabel.textContent = msg().locating;
    setStatus(msg().geoWaiting);

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (!finishLocationRequest(request)) { return; }
        els.areaInput.value = "";
        setOrigin({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          source: "gps",
          label: msg().yourLocationLabel
        }, true);
      },
      function (err) {
        if (!finishLocationRequest(request)) { return; }
        var text = msg().geoError;
        if (err.code === 1) {
          text = msg().geoDenied;
        } else if (err.code === 2) {
          text = msg().geoUnavailable;
        } else if (err.code === 3) {
          text = msg().geoTimeout;
        }
        setStatus(text, "warn");
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 60000 }
    );
  }

  async function useTypedArea() {
    var text = els.areaInput.value.trim();
    if (!text) {
      if (state.origin?.area) setOrigin(null);
      setStatus(msg().enterAreaPrompt, "warn");
      return;
    }
    var request = beginLocationRequest();
    if (state.origin?.area !== text && (state.origin || state.results.length)) setOrigin(null);
    setStatus(msg().lookingUp(text));
    try {
      var area = await Data.findArea(text, state.lang, request.signal);
      if (!finishLocationRequest(request)) { return; }
      if (!area) {
        setStatus(msg().areaNotFound(text), "warn");
        return;
      }
      setOrigin({ ...area, source: "area", label: text, area: text }, false);
    } catch (error) {
      if (!finishLocationRequest(request)) { return; }
      setStatus(msg().areaError(error.message), "warn");
    }
  }

  /* ---------- visited (per session) ---------- */

  function visitedCount() {
    return Object.keys(state.visited).length;
  }

  function isVisited(placeId) {
    return Boolean(placeId && state.visited[placeId]);
  }

  function visitedPlaceNames() {
    return Object.keys(state.visited)
      .map(function (id) { return state.visited[id]?.name; })
      .filter(Boolean);
  }

  function renderVisitedBar() {
    var total = visitedCount();
    if (!total) {
      els.visitedBar.hidden = true;
      els.visitedBar.innerHTML = "";
      return;
    }
    els.visitedBar.hidden = false;
    els.visitedBar.innerHTML =
      "<span>" + esc(msg().visitedHiddenCount(total)) + "</span>" +
      '<button type="button" id="visited-reset-btn" class="visited-reset">' + esc(msg().visitedReset) + "</button>";
  }

  function markPlaceVisited(place) {
    if (!place || !place.place_id) return;
    state.visited[place.place_id] = { name: place.name, at: Date.now() };
    saveVisitedMap(state.visited);
    var currentIndex = state.results.findIndex(function (p) { return p.place_id === place.place_id; });
    state.results = state.results.filter(function (p) { return p.place_id !== place.place_id; });
    state.hiddenByVisited += 1;
    var nextPlace = state.results[currentIndex] || state.results[currentIndex - 1] || state.results[0] || null;
    state.selectedId = nextPlace ? nextPlace.place_id : null;
    state.focused = false;
    updateResultsTitle();
    syncUrlFromState();
    renderList();
    renderDetail();
  }

  function resetVisitedPlaces() {
    state.visited = {};
    state.hiddenByVisited = 0;
    saveVisitedMap(state.visited);
    renderVisitedBar();
    runSearch({ focusId: state.focused ? state.selectedId : null });
  }

  /* ---------- search and list ---------- */

  function updateResultsTitle() {
    document.getElementById("results-title").textContent = state.focused
      ? msg().focusedTitle : msg().resultsTitle[state.sort];
  }

  function renderLoadingList() {
    els.count.textContent = "0";
    els.results.setAttribute("aria-busy", "true");
    els.results.innerHTML = emptyBlock("search", msg().searchingTitle, msg().searchingText);
  }

  /* ---------- results map ---------- */

  var mapReady = false;
  var mapFitKey = "";
  var routeFitKey = "";

  function mapAvailable() {
    return Boolean(els.mapPanel && window.ResultsMap && window.ResultsMap.isAvailable());
  }

  function renderMapLegend() {
    var m = msg();
    var html =
      '<span class="lg-origin">' + esc(m.mapOrigin) + "</span>" +
      '<span class="lg-pins">' + esc(m.mapLegendPins) + "</span>" +
      '<span class="lg-route">' + esc(m.mapLegendRoute) + "</span>";
    if (state.itineraryRoute?.geometry?.length) {
      html += '<span class="lg-itinerary">' + esc(m.mapLegendItinerary) + "</span>";
    }
    els.mapLegend.innerHTML = html;
  }

  function syncMap() {
    if (!mapAvailable()) { return; }
    var show = Boolean(state.origin && state.results.length);
    els.mapPanel.hidden = !show;
    if (!show) {
      mapFitKey = "";
      routeFitKey = "";
      if (mapReady) {
        window.ResultsMap.setData({ places: [] });
        window.ResultsMap.setRoute(null);
        window.ResultsMap.setItineraryRoute(null);
      }
      return;
    }
    if (!mapReady) {
      mapReady = window.ResultsMap.init(els.mapContainer, { onSelect: selectPlaceFromMap });
      if (!mapReady) {
        els.mapPanel.hidden = true;
        return;
      }
    }
    var fitKey = state.origin.latitude + "," + state.origin.longitude + "|" +
      state.results.map(function (p) { return p.place_id; }).join(",");
    window.ResultsMap.setLabels({ origin: msg().mapOrigin });
    window.ResultsMap.setData({
      origin: state.origin,
      places: state.results.map(function (p) {
        return {
          id: p.place_id,
          name: p.name,
          category: p.category || state.category,
          latitude: p.location.latitude,
          longitude: p.location.longitude
        };
      }),
      selectedId: state.selectedId,
      fit: fitKey !== mapFitKey
    });
    mapFitKey = fitKey;
    window.ResultsMap.setItineraryRoute(state.itineraryRoute?.geometry || null);
    renderMapLegend();
  }

  /* Draw the route to the selected place. Only re-fit the map when the place,
     start or travel mode changed, so unrelated re-renders do not move the map. */
  function syncRouteLine(place, route) {
    if (!mapReady) { return; }
    var key = place.place_id + "|" + state.origin.latitude + "," + state.origin.longitude + "|" + state.mode;
    // The routing service snaps the line to the nearest road, so its ends sit a
    // little away from the pins. Add the exact start and place so the line meets both pins.
    var line = route?.geometry?.length
      ? [[state.origin.latitude, state.origin.longitude]]
        .concat(route.geometry)
        .concat([[place.location.latitude, place.location.longitude]])
      : null;
    window.ResultsMap.setRoute(line, { fit: key !== routeFitKey });
    if (route?.geometry) { routeFitKey = key; }
  }

  function selectPlace(id, options) {
    recommendationRequest?.abort();
    if (id === state.selectedId) { return false; }
    var selected = els.results.querySelector(".selected");
    selected?.classList.remove("selected");
    selected?.setAttribute("aria-pressed", "false");
    var item = Array.prototype.find.call(els.results.querySelectorAll(".place-item"), function (el) {
      return el.getAttribute("data-id") === id;
    });
    item?.classList.add("selected");
    item?.setAttribute("aria-pressed", "true");
    state.selectedId = id;
    syncUrlFromState();
    renderDetail();
    if (mapReady) { window.ResultsMap.select(id); }
    if (options?.fromMap) { item?.scrollIntoView({ block: "nearest" }); }
    return true;
  }

  function selectPlaceFromMap(id) {
    selectPlace(id, { fromMap: true });
    scrollDetailIntoViewOnMobile();
  }

  function renderList() {
    renderListContent();
    syncMap();
  }

  function renderListContent() {
    els.results.removeAttribute("aria-busy");
    els.count.textContent = state.results.length;
    renderVisitedBar();

    if (!state.origin && !state.results.length) {
      els.results.innerHTML = emptyBlock("pin", msg().pickStartTitle, msg().pickStartText);
      return;
    }

    if (!state.results.length) {
      if (state.hiddenByVisited > 0) {
        els.results.innerHTML = emptyBlock("search", msg().allVisitedTitle, msg().allVisitedText);
        return;
      }
      els.results.innerHTML = emptyBlock("search", msg().noMatchTitle, msg().noMatchText);
      return;
    }

    var html = "";
    state.results.forEach(function (p, i) {
      var selected = p.place_id === state.selectedId;
      var itemCategory = p.category || state.category;
      var savedMark = isFavorite(p.place_id) ? ' <span class="fav-inline-star" aria-label="Saved">★</span>' : "";
      html +=
        '<button type="button" class="place-item cat-' + esc(itemCategory) + (selected ? " selected" : "") +
        '" data-id="' + esc(p.place_id) + '" aria-pressed="' + selected + '">' +
        '<span class="rank">' + (i + 1) + "</span>" +
        '<span><span class="place-name">' + esc(p.name) + savedMark + "</span>" +
        '<span class="place-meta">' + esc(p.type || msg().categories[itemCategory] || msg().categories[state.category]) + "</span></span>" +
        '<span class="place-side"><span class="place-dist">' + formatDistance(p.distance_meters) + "</span>" +
        '<span class="place-rate">' + ratingText(p.rating) + "</span></span>" +
        "</button>";
    });
    els.results.innerHTML = html;
  }

  function showFocusedPlace(place) {
    // Keep a directly opened place separate from ranked, open-at-time results.
    state.focused = true;
    state.category = place.category;
    els.form.elements.category.value = place.category;
    state.query = place.name;
    els.query.value = place.name;
    state.results = [place];
    state.selectedId = place.place_id;
    renderSuggestions();
    updateResultsTitle();
  }

  async function runSearch({ focusId, restoreId, resolvedPlace, fromChat, focusDirections } = {}) {
    var previousId = state.selectedId;
    recommendationRequest?.abort();
    searchRequest?.abort();
    detailRequest?.abort();
    state.results = [];
    state.selectedId = null;
    state.focused = false;
    state.hiddenByVisited = 0;
    renderSuggestions();
    if (!focusId && !resolvedPlace && state.origin?.timezone) {
      useVisitZone(state.origin.timezone);
    }
    updateVisitTime();
    updateResultsTitle();
    syncUrlFromState();
    if (!state.origin && !focusId && !resolvedPlace) {
      renderList();
      renderDetail();
      return;
    }

    var request = new AbortController();
    searchRequest = request;
    syncMap();
    renderLoadingList();
    els.detail.className = "panel detail-panel";
    els.detail.innerHTML = emptyBlock("pin", msg().selectPlaceTitle, msg().selectPlacePending);

    try {
      if (!focusId && !resolvedPlace) {
        if (state.origin.lookup) {
          await state.origin.lookup;
          if (request.signal.aborted) return;
          delete state.origin.lookup;
          useVisitZone(state.origin.timezone);
          updateVisitTime();
        }
        var list = await Data.searchPlaces(state, request.signal);
        if (request.signal.aborted) return;
        // Fallback for old shared URLs or a failed reverse geocode.
        if (!state.origin.timezone && list[0]?.timezone) {
          state.origin.timezone = list[0].timezone;
          var searchedAt = state.at;
          useVisitZone(state.origin.timezone);
          updateVisitTime();
          if (searchedAt !== state.at) {
            list = await Data.searchPlaces(state, request.signal);
            if (request.signal.aborted) return;
          }
        }
        state.results = list.filter(function (p) { return !isVisited(p.place_id); });
        state.hiddenByVisited = list.length - state.results.length;
        var stillThere = state.results.some(function (p) { return p.place_id === previousId; });
        state.selectedId = stillThere ? previousId : state.results[0]?.place_id || null;
        if (restoreId && !stillThere && !isVisited(restoreId)) focusId = restoreId;
      }
      if (focusId) {
        resolvedPlace = await Data.getSelectedPlace(focusId, state, request.signal);
        if (request.signal.aborted) return;
      }
      if (resolvedPlace) {
        var requestedAt = state.at;
        useVisitZone(resolvedPlace.timezone || state.origin?.timezone);
        updateVisitTime();
        if (requestedAt !== state.at) {
          resolvedPlace = await Data.getSelectedPlace(resolvedPlace.place_id, state, request.signal);
          if (request.signal.aborted) return;
        }
        showFocusedPlace(resolvedPlace);
      }
      syncUrlFromState();
      renderList();
      await renderDetail({ fromChat, focusDirections });
    } catch {
      if (request.signal.aborted) return;
      state.results = [];
      state.selectedId = null;
      state.focused = false;
      syncUrlFromState();
      syncMap();
      updateResultsTitle();
      els.count.textContent = "0";
      els.results.removeAttribute("aria-busy");
      els.results.innerHTML = emptyBlock("search", msg().loadErrorTitle, msg().loadErrorText);
      els.detail.innerHTML = emptyBlock("pin", msg().selectPlaceTitle, msg().selectPlaceRetry);
    }
  }

  /* ---------- detail ---------- */

  function selectedPlace() {
    return state.results.find(function (place) { return place.place_id === state.selectedId; });
  }

  function renderReviews(reviews) {
    if (!Array.isArray(reviews)) return "";
    var visible = reviews
      .filter(function (review) { return review?.text?.text?.trim(); })
      .slice(0, 3);
    if (!visible.length) return "";
    var items = visible.map(function (review) {
      var author = review.authorAttribution?.displayName || msg().anonymousReviewer;
      var when = review.relativePublishTimeDescription || "";
      var stars = Number.isFinite(review.rating) ? ratingText(review.rating) : "";
      return (
        '<li class="review-item">' +
        '<div class="review-head">' +
        '<span class="review-author">' + esc(author) + "</span>" +
        '<span class="review-meta">' + stars + (when ? " · " + esc(when) : "") + "</span>" +
        "</div>" +
        '<p class="review-text">' + esc(review.text.text.trim()) + "</p>" +
        "</li>"
      );
    }).join("");
    return (
      '<details class="place-reviews">' +
      "<summary>" + esc(msg().reviewsHeading(visible.length)) + "</summary>" +
      '<ul class="review-list">' + items + "</ul>" +
      "</details>"
    );
  }

  function bindVisitTip(context, signal) {
    var button = document.getElementById("d-tip-button");
    var output = document.getElementById("d-tip-output");
    button.disabled = false;
    button.addEventListener("click", async function () {
      button.disabled = true;
      output.hidden = false;
      output.textContent = msg().geminiLoading;
      try {
        var tip = await Data.getVisitTip(context, signal);
        if (!signal.aborted) { output.textContent = tip; }
      } catch (error) {
        if (!signal.aborted) {
          output.textContent = error?.message ? msg().geminiUnavailable + " (" + error.message + ")" : msg().geminiUnavailable;
        }
      } finally {
        if (!signal.aborted) { button.disabled = false; }
      }
    });
  }

  /* ---------- price, contact and photos in the details panel ---------- */

  function safeWebsite(raw) {
    try {
      var url = new URL(raw);
      return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch {
      return null;
    }
  }

  function phoneHref(raw) {
    if (typeof raw !== "string") return null;
    var digits = raw.replace(/[^\d+]/g, "");
    return /\d/.test(digits) ? "tel:" + digits : null;
  }

  function photoUrl(name) {
    return "/api/places/photo?name=" + encodeURIComponent(name) + "&max_width=640";
  }

  function renderPhotos(photos, place, m) {
    var box = document.getElementById("d-photos");
    if (!box || !Array.isArray(photos)) return;
    var html = "";
    photos.slice(0, 3).forEach(function (photo, i) {
      if (!photo || typeof photo.name !== "string") return;
      var credit = "";
      var author = photo.attribution;
      if (author && author.name) {
        var label = esc(m.photoBy(author.name));
        credit = typeof author.uri === "string" && /^https:\/\//i.test(author.uri)
          ? '<a href="' + esc(author.uri) + '" target="_blank" rel="noopener noreferrer">' + label + "</a>"
          : label;
      }
      html +=
        '<figure class="detail-photo"><img src="' + esc(photoUrl(photo.name)) + '" alt="' +
        esc(m.photoAlt(place.name, i + 1)) + '" loading="lazy">' +
        (credit ? "<figcaption>" + credit + "</figcaption>" : "") + "</figure>";
    });
    if (!html) return;
    box.innerHTML = html;
    box.hidden = false;
    box.querySelectorAll("img").forEach(function (img) {
      img.addEventListener("error", function () {
        img.closest("figure")?.remove();
        if (!box.querySelector("figure")) { box.hidden = true; }
      });
    });
  }

  function renderPlaceExtras(details, place, m) {
    var list = document.getElementById("d-info");
    if (!details || !list) return;
    var rows = "";
    var level = details.price_level;
    if (Number.isInteger(level) && level >= 0 && level <= 4) {
      var price = esc(m.priceLevels[level]);
      rows += "<li><span>" + esc(m.priceLabel) + "</span><span>" + price + "</span></li>";
    }
    var tel = phoneHref(details.phone);
    if (tel) {
      rows += "<li><span>" + esc(m.phoneLabel) + '</span><span><a href="' + esc(tel) + '">' +
        esc(details.phone) + "</a></span></li>";
    }
    var site = safeWebsite(details.website);
    if (site) {
      rows += "<li><span>" + esc(m.websiteLabel) + '</span><span><a href="' + esc(site.href) +
        '" target="_blank" rel="noopener noreferrer">' + esc(site.hostname.replace(/^www\./, "")) + "</a></span></li>";
    }
    if (rows) { list.insertAdjacentHTML("beforeend", rows); }
    renderPhotos(details.photos, place, m);
  }

  async function renderDetail(options) {
    var opts = options || {};
    detailRequest?.abort();
    var place = selectedPlace();
    if (mapReady) { window.ResultsMap.setRoute(null); }

    if (!place) {
      els.detail.className = "panel detail-panel";
      els.detail.innerHTML = state.origin && !state.results.length
        ? emptyBlock("search", msg().nothingToShowTitle, msg().nothingToShowText)
        : emptyBlock("pin", msg().selectPlaceTitle, msg().selectPlacePrompt);
      return;
    }

    var request = new AbortController();
    detailRequest = request;
    var visitAt = state.at;
    var category = place.category || state.category;
    var lang = state.lang;
    var mode = state.mode;
    var m = msg();
    var hasOrigin = Boolean(state.origin);
    var dirHref = directionsUrl(state.origin, place.location);
    var dirBtnClass = opts.focusDirections ? "btn btn-accent directions-highlight" : "btn btn-outline-dark";
    els.detail.className = "panel detail-panel cat-" + category;

    var skeleton = '<span class="skeleton"></span>';
    els.detail.innerHTML =
      '<div class="detail-top">' +
      '<span class="tag">' + esc(m.categories[category] || m.categories[state.category]) + "</span>" +
      (place.type ? '<span class="tag tag-soft">' + esc(place.type) + "</span>" : "") +
      '<h2 class="detail-name">' + esc(place.name) + "</h2>" +
      '<p class="detail-address">' + esc(place.address || m.addressUnavailable) + "</p>" +
      '<span class="place-source" translate="no">Google Maps</span></div>' +
      '<div class="detail-body">' +
      (opts.fromChat ? '<div class="chat-picked-banner" role="status">' + esc(m.chatPickedBanner) + "</div>" : "") +
      '<div class="detail-photos" id="d-photos" hidden></div>' +
      '<div class="stat-grid">' +
      '<div class="stat"><div class="stat-label">' + esc(m.ratingLabel) + '</div><div class="stat-value" id="d-rating">' +
      ratingText(place.rating) + "</div>" +
      '<div class="stat-sub" id="d-rating-sub">&nbsp;</div></div>' +
      '<div class="stat"><div class="stat-label">' + esc(m.travelTimeLabel[mode]) + '</div><div class="stat-value" id="d-walk">' +
      (hasOrigin ? skeleton : esc("—")) + "</div>" +
      '<div class="stat-sub" id="d-walk-sub">' + (hasOrigin ? "&nbsp;" : esc(m.pickOriginForTravel)) + "</div></div>" +
      '<div class="stat"><div class="stat-label">' + esc(m.weatherAtLabel(pad(state.hour))) + '</div><div class="stat-value" id="d-weather">' + skeleton + "</div>" +
      '<div class="stat-sub" id="d-weather-sub">&nbsp;</div></div>' +
      "</div>" +
      '<ul class="info-list" id="d-info">' +
      "<li><span>" + esc(m.atSelectedTime) + "</span><span>" + esc(openingStatus(place.open_at)) + "</span></li>" +
      "<li><span>" + esc(m.straightLineDistance) + "</span><span>" + formatDistance(place.distance_meters) + "</span></li>" +
      "</ul>" +
      '<details class="opening-hours" id="d-hours" hidden><summary>' + esc(m.regularHours) + "</summary><ul></ul></details>" +
      '<div id="d-reviews"></div>' +
      '<section class="visit-tip" aria-label="Gemini visit tip">' +
      '<div class="detail-actions">' +
      '<a id="d-directions-link" class="' + dirBtnClass + '" href="' + esc(dirHref) + '" target="_blank" rel="noopener">' + esc(m.directionsBtn[mode]) + "</a>" +
      '<button id="d-itinerary-button" class="btn btn-outline-dark' + (itineraryIndex(place.place_id) !== -1 ? " btn-route-active" : "") + '" type="button">' +
      esc(itineraryIndex(place.place_id) !== -1 ? m.routeInList(itineraryIndex(place.place_id) + 1) : m.routeAdd) + "</button>" +
      '<button id="d-fav-button" class="btn btn-outline-dark' + (isFavorite(place.place_id) ? " btn-fav-active" : "") + '" type="button">' +
      esc(isFavorite(place.place_id) ? "★ " + m.favoriteSaved : "☆ " + m.favoriteAdd) + "</button>" +
      '<button id="d-tip-button" class="btn btn-outline-dark" type="button" disabled>' + esc(m.geminiBtn) + "</button>" +
      '<button id="d-visited-button" class="btn btn-outline-dark btn-visited" type="button">' + esc(m.visitedBtn) + "</button>" +
      "</div>" +
      '<p class="visit-tip-output" id="d-tip-output" role="status" hidden></p></section>' +
      "</div>";

    document.getElementById("d-itinerary-button")?.addEventListener("click", function () {
      toggleItineraryStop(place);
    });
    document.getElementById("d-fav-button")?.addEventListener("click", function () {
      toggleFavorite(place);
    });
    var visitedBtn = document.getElementById("d-visited-button");
    if (isVisited(place.place_id)) {
      visitedBtn.disabled = true;
      visitedBtn.textContent = m.visitedLabel;
    }
    visitedBtn?.addEventListener("click", function () {
      markPlaceVisited(place);
    });

    var signal = request.signal;
    var [placeResult, routeResult, weatherResult] = await Promise.allSettled([
      Data.getPlaceDetails(place.place_id, lang, signal),
      hasOrigin ? Data.getRoute(state.origin, place.location, mode, signal) : Promise.resolve(null),
      Data.getWeather(place.location, visitAt, signal)
    ]);
    if (signal.aborted) { return; }

    var details = placeResult.value;
    var route = routeResult.value;
    var weather = weatherResult.value;
    if (hasOrigin) { syncRouteLine(place, route); }
    var weatherPair = weather ? weatherCondition(weather.weather_code, weather.is_day) : [null, ""];

    bindVisitTip({
      category: category,
      visit_at: visitAt,
      // The tip treats this as walking time, so send it only for walking routes.
      walking_minutes: mode === "walk" ? route?.duration_minutes : undefined,
      temperature_celsius: weather?.temperature_celsius,
      precipitation_probability: weather?.precipitation_probability,
      wind_speed_kmh: weather?.wind_speed_kmh,
      weather_description: weatherPair[1] || undefined,
      place_name: place.name,
      place_type: place.type || undefined,
      lang: lang
    }, signal);

    document.getElementById("d-rating").innerHTML = ratingText(details?.rating ?? place.rating);
    document.getElementById("d-rating-sub").textContent = Number.isFinite(details?.user_rating_count)
      ? m.reviewsCount(details.user_rating_count)
      : m.reviewCountUnavailable;

    renderPlaceExtras(details, place, m);

    var schedule = details?.opening_hours?.weekdayDescriptions;
    if (schedule?.length) {
      var hours = document.getElementById("d-hours");
      hours.querySelector("ul").innerHTML = schedule.map(function (day) {
        return "<li>" + esc(day) + "</li>";
      }).join("");
      hours.hidden = false;
    }

    var reviewsContainer = document.getElementById("d-reviews");
    if (reviewsContainer) {
      reviewsContainer.innerHTML = renderReviews(details?.reviews);
    }

    if (hasOrigin) {
      document.getElementById("d-walk").textContent = route ? formatDuration(route.duration_minutes) : m.unavailable;
      var routeNote = routeResult.reason?.code === "route_too_long" ? m.routeTooLong : "";
      document.getElementById("d-walk-sub").textContent = route
        ? formatDistance(route.distance_meters) + " " + m.travelBy[mode] : routeNote;
    }
    if (!weather) {
      document.getElementById("d-weather").textContent = m.unavailable;
      return;
    }
    var icon = weatherPair[0];
    var description = weatherPair[1];
    var temperature = Number.isFinite(weather.temperature_celsius) ? weather.temperature_celsius + "°C" : m.unavailable;
    document.getElementById("d-weather").innerHTML = (icon ? weatherIcon(icon) : "") + temperature;
    var conditions = [description];
    if (Number.isFinite(weather.precipitation_probability)) {
      conditions.push(m.precipChance(weather.precipitation_probability));
    }
    if (Number.isFinite(weather.wind_speed_kmh)) {
      conditions.push(m.windSpeed(weather.wind_speed_kmh));
    }
    document.getElementById("d-weather-sub").textContent = conditions.filter(Boolean).join(" · ");
  }

  /* ---------- events ---------- */

  function readForm() {
    state.category = els.form.elements.category.value;
    state.date = els.date.value;
    state.hour = parseInt(els.hour.value, 10);
    state.query = els.query.value.trim();
    state.radius = Number(els.radius.value);
    state.sort = els.sort.value;
    state.mode = els.mode.value;
  }

  els.langButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setLanguage(btn.getAttribute("data-lang"));
    });
  });

  els.locateBtn.addEventListener("click", useMyLocation);

  els.mapBtn.addEventListener("click", useMapLocation);

  els.areaBtn.addEventListener("click", useTypedArea);

  els.areaInput.addEventListener("input", function () {
    if (locationRequest) {
      locationRequest.abort();
      locationRequest = null;
      resetLocateButton();
      setStatus("");
    }
  });

  els.areaInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      useTypedArea();
    }
  });

  function submitSearch(keepFocus) {
    var focusId = keepFocus && state.focused && els.query.value.trim() === state.query
      ? state.selectedId : null;
    readForm();
    var area = els.areaInput.value.trim();
    if (area && area !== state.origin?.area) {
      useTypedArea();
      return;
    }
    if (!area && state.origin?.area) {
      setOrigin(null);
      setStatus(msg().chooseStartWarn, "warn");
      return;
    }
    if (!state.origin && !locationRequest && !focusId) {
      setStatus(msg().chooseStartWarn, "warn");
    }
    runSearch({ focusId });
  }

  els.form.addEventListener("submit", function (e) {
    e.preventDefault();
    submitSearch(false);
  });

  els.form.addEventListener("change", function (e) {
    if (e.target.name === "category") {
      els.query.value = "";
    }
    if (e.target.id === "hour-select") hourChosen = true;
    if (e.target.id === "date-select") dateChosen = true;
    var searchFields = ["date-select", "hour-select", "radius-select", "sort-select"];
    if (e.target.name === "category" || searchFields.indexOf(e.target.id) !== -1) {
      submitSearch(e.target.id === "date-select" || e.target.id === "hour-select");
    }
    if (e.target.id === "mode-select") {
      // Places do not depend on the travel mode; only times and directions change.
      state.mode = els.mode.value;
      syncUrlFromState();
      renderDetail();
      if (state.itinerary.length) refreshItineraryRoute();
    }
  });

  els.suggestions.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) { return; }
    els.query.value = chip.getAttribute("data-word");
    submitSearch(false);
  });

  /* On narrow screens the details panel sits below the results list,
     so bring it into view after the user picks a result. */
  function scrollDetailIntoViewOnMobile() {
    if (!window.matchMedia("(max-width: 991.98px)").matches) { return; }
    scrollToDetail();
  }

  function scrollToDetail() {
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    els.detail.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  els.favoritesToggleBtn.addEventListener("click", function () {
    state.favoritesOpen = !state.favoritesOpen;
    renderFavorites();
  });

  els.shareBtn.addEventListener("click", copyShareLink);

  els.favoritesPanel.addEventListener("click", function (e) {
    var card = e.target.closest(".fav-card");
    if (!card) return;
    var id = card.getAttribute("data-id");
    var fav = state.favorites[id];
    if (!fav) return;
    if (e.target.closest(".fav-remove-btn")) {
      toggleFavorite(fav);
      return;
    }
    if (e.target.closest(".fav-route-btn")) {
      toggleItineraryStop(fav);
      return;
    }
    if (e.target.closest(".fav-open")) {
      openSavedOrRoutePlace(fav);
    }
  });

  els.itineraryPanel.addEventListener("click", function (e) {
    if (e.target.closest("#itinerary-clear-btn")) {
      clearItinerary();
      return;
    }
    var stopRow = e.target.closest(".itinerary-stop[data-index]");
    if (!stopRow) return;
    var idx = Number(stopRow.getAttribute("data-index"));
    var stop = state.itinerary[idx];
    if (!stop) return;
    if (e.target.closest(".stop-up")) {
      moveItineraryStop(idx, -1);
      return;
    }
    if (e.target.closest(".stop-down")) {
      moveItineraryStop(idx, 1);
      return;
    }
    if (e.target.closest(".stop-remove")) {
      toggleItineraryStop(stop);
      return;
    }
    if (e.target.closest(".stop-open")) {
      openSavedOrRoutePlace(stop);
    }
  });

  els.visitedBar.addEventListener("click", function (e) {
    if (e.target.closest("#visited-reset-btn")) {
      resetVisitedPlaces();
    }
  });

  els.results.addEventListener("click", function (e) {
    var item = e.target.closest(".place-item");
    if (!item) { return; }
    selectPlace(item.getAttribute("data-id"));
    scrollDetailIntoViewOnMobile();
  });

  /* ---------- chat bridge ---------- */

  window.TourApp = {
    getChatContext: function () {
      return {
        lang: state.lang,
        origin: state.origin ? {
          latitude: state.origin.latitude,
          longitude: state.origin.longitude,
          label: state.origin.resolvedLabel || state.origin.label || null
        } : null,
        visit_at: state.at || null,
        category: state.category,
        places: state.results.slice(0, 12).map(function (p) {
          return {
            place_id: p.place_id,
            name: p.name,
            type: p.type || null,
            address: p.address || null,
            distance_meters: Number.isFinite(p.distance_meters) ? p.distance_meters : null,
            rating: Number.isFinite(p.rating) ? p.rating : null
          };
        }),
        visited_places: visitedPlaceNames()
      };
    },

    selectFromChat: async function (rec, options) {
      recommendationRequest?.abort();
      var focusDirections = Boolean(options?.focusDirections);
      var place = rec.place_id
        ? state.results.find(function (p) { return p.place_id === rec.place_id; })
        : null;

      if (place) {
        state.selectedId = place.place_id;
        syncUrlFromState();
        renderList();
        await renderDetail({ fromChat: true, focusDirections });
      } else {
        var request = new AbortController();
        recommendationRequest = request;
        place = await Data.resolvePlace({
          query: rec.search_query || rec.name,
          origin: state.origin,
          at: state.at,
          lang: state.lang
        }, request.signal);
        if (request.signal.aborted || !place) return null;
        recommendationRequest = null;
        await runSearch({ resolvedPlace: place, fromChat: true, focusDirections });
      }

      if (state.selectedId !== place.place_id) return null;
      if (focusDirections) {
        var link = document.getElementById("d-directions-link");
        link.focus({ preventScroll: true });
        link.scrollIntoView({ block: "center" });
      } else {
        scrollToDetail();
      }
      return {
        place: place,
        directionsUrl: directionsUrl(state.origin, place.location)
      };
    }
  };

  /* ---------- start ---------- */

  setupHours();
  restoreStateFromUrl();
  if (!state.date) { state.date = defaultDate(); }
  renderDateOptions();
  applyStaticCopy();
  readForm();
  if (state.origin) {
    setStatus(msg().searchingAround(state.origin.label), "ok");
  }
  if (state.itinerary.length) {
    refreshItineraryRoute();
  }
  runSearch({ focusId: state.focused ? state.selectedId : null, restoreId: state.selectedId });
})();
