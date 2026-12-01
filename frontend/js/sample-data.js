/*
 * Sample data for the nearby places page.
 *
 * This file stands in for the backend. The page only talks to the functions on
 * window.TourData (searchPlaces, getRoute, getWeather, findArea), and every one
 * of them returns a Promise. When the backend is ready, replace the bodies of
 * these functions with fetch() calls and keep the same return shapes.
 *
 * All ratings, hours and weather values below are made up for demo purposes.
 */
(function () {
  "use strict";

  /* Area the sample data covers (central Ankara). */
  var COVERAGE = { lat: 39.92, lng: 32.855, radiusKm: 15, label: "Ankara" };

  /* Named areas the user can type in manually. */
  var AREAS = [
    { name: "Kizilay", lat: 39.9208, lng: 32.8541 },
    { name: "Tunali Hilmi", lat: 39.9066, lng: 32.86 },
    { name: "Cankaya", lat: 39.9, lng: 32.862 },
    { name: "Ulus", lat: 39.942, lng: 32.857 },
    { name: "Hamamonu", lat: 39.9372, lng: 32.858 },
    { name: "Atakule", lat: 39.8885, lng: 32.8553 }
  ];

  /* open / close are hours of the day (24 means midnight, 0 to 24 is always open). */
  var PLACES = [
    /* Eat */
    {
      id: "e1", name: "Mola Coffee House", category: "eat", type: "Cafe",
      tags: ["cafe", "coffee", "breakfast", "dessert"],
      lat: 39.9205, lng: 32.8545, rating: 4.6, reviews: 842,
      address: "Kizilay, Cankaya", open: 8, close: 23, price: "$$",
      description: "Small roastery cafe with filter coffee, house cakes and a quiet back room."
    },
    {
      id: "e2", name: "Sabah Bakery & Cafe", category: "eat", type: "Bakery",
      tags: ["cafe", "bakery", "breakfast", "pastry"],
      lat: 39.907, lng: 32.8595, rating: 4.5, reviews: 611,
      address: "Tunali Hilmi Avenue", open: 7, close: 22, price: "$$",
      description: "Fresh simit, borek and sourdough all day, with a sunny terrace on the avenue."
    },
    {
      id: "e3", name: "Hamamonu Courtyard Kitchen", category: "eat", type: "Turkish restaurant",
      tags: ["restaurant", "turkish", "traditional", "dinner", "lunch"],
      lat: 39.9371, lng: 32.8588, rating: 4.7, reviews: 1290,
      address: "Hamamonu, Altindag", open: 11, close: 23, price: "$$",
      description: "Home-style Anatolian dishes served in a restored old Ankara house with a stone courtyard."
    },
    {
      id: "e4", name: "Cinar Kebab House", category: "eat", type: "Kebab restaurant",
      tags: ["restaurant", "kebab", "grill", "lunch", "dinner"],
      lat: 39.942, lng: 32.857, rating: 4.4, reviews: 978,
      address: "Ulus, Altindag", open: 11, close: 22, price: "$$",
      description: "Charcoal grill with lamb, lentil soup and fresh bread. Busy at lunchtime."
    },
    {
      id: "e5", name: "Lale Tea Garden", category: "eat", type: "Tea garden",
      tags: ["tea", "cafe", "garden", "snacks", "park"],
      lat: 39.9365, lng: 32.848, rating: 4.3, reviews: 455,
      address: "Genclik Park, Ulus", open: 9, close: 22, price: "$",
      description: "Classic tea garden by the park lake. Strong tea, toasted sandwiches and board games."
    },
    {
      id: "e6", name: "Kugulu Terrace Cafe", category: "eat", type: "Cafe",
      tags: ["cafe", "coffee", "brunch", "park", "dessert"],
      lat: 39.9035, lng: 32.859, rating: 4.5, reviews: 720,
      address: "Next to Kugulu Park, Cankaya", open: 9, close: 24, price: "$$",
      description: "Relaxed terrace overlooking the park, known for its brunch plates and cheesecake."
    },
    {
      id: "e7", name: "Anatolian Meze Bar", category: "eat", type: "Restaurant",
      tags: ["restaurant", "meze", "dinner", "bar", "turkish"],
      lat: 39.9, lng: 32.862, rating: 4.6, reviews: 534,
      address: "Cankaya", open: 17, close: 24, price: "$$$",
      description: "Evening meze tables with a long list of regional starters and live acoustic music on weekends."
    },
    {
      id: "e8", name: "Atakule Sky Dessert", category: "eat", type: "Dessert shop",
      tags: ["dessert", "cafe", "baklava", "ice cream", "view"],
      lat: 39.889, lng: 32.855, rating: 4.2, reviews: 389,
      address: "Atakule Tower, Cankaya", open: 10, close: 23, price: "$$",
      description: "Baklava, kunefe and ice cream with a wide view of the city from the tower terrace."
    },

    /* Shop */
    {
      id: "s1", name: "Paper & Page Bookstore", category: "shop", type: "Bookstore",
      tags: ["bookstore", "books", "stationery", "gifts"],
      lat: 39.9215, lng: 32.853, rating: 4.7, reviews: 913,
      address: "Kizilay, Cankaya", open: 10, close: 21, price: "$$",
      description: "Independent bookstore with Turkish and English fiction, travel guides and a reading corner."
    },
    {
      id: "s2", name: "Second Chapter Used Books", category: "shop", type: "Used bookstore",
      tags: ["bookstore", "books", "used", "vintage", "maps"],
      lat: 39.919, lng: 32.856, rating: 4.5, reviews: 276,
      address: "Sakarya Street, Cankaya", open: 10, close: 20, price: "$",
      description: "Floor-to-ceiling shelves of second-hand books, old maps and postcards."
    },
    {
      id: "s3", name: "Atakule Craft Market", category: "shop", type: "Craft market",
      tags: ["crafts", "souvenirs", "gifts", "handmade", "market"],
      lat: 39.8885, lng: 32.856, rating: 4.3, reviews: 301,
      address: "Atakule Tower, Cankaya", open: 10, close: 21, price: "$$",
      description: "Local makers selling ceramics, textiles, jewelry and Ankara souvenirs."
    },
    {
      id: "s4", name: "Tunali Boutique Row", category: "shop", type: "Clothing boutiques",
      tags: ["clothing", "fashion", "boutique", "shoes"],
      lat: 39.906, lng: 32.861, rating: 4.1, reviews: 214,
      address: "Tunali Hilmi Avenue", open: 10, close: 21, price: "$$$",
      description: "A short stretch of independent fashion boutiques and shoe shops."
    },
    {
      id: "s5", name: "Hamamonu Antique Lane", category: "shop", type: "Antiques",
      tags: ["antiques", "vintage", "souvenirs", "handmade", "copper"],
      lat: 39.9375, lng: 32.8575, rating: 4.6, reviews: 388,
      address: "Hamamonu, Altindag", open: 10, close: 19, price: "$$",
      description: "Narrow lane of antique dealers and copperware workshops in the old quarter."
    },
    {
      id: "s6", name: "Kizilay Vinyl & Music", category: "shop", type: "Music shop",
      tags: ["music", "records", "vinyl", "instruments"],
      lat: 39.9195, lng: 32.851, rating: 4.4, reviews: 197,
      address: "Kizilay, Cankaya", open: 11, close: 21, price: "$$",
      description: "Records, cassettes and a wall of folk instruments including baglama and ney."
    },

    /* Visit */
    {
      id: "v1", name: "Museum of Anatolian Civilizations", category: "visit", type: "Museum",
      tags: ["museum", "history", "archaeology", "culture"],
      lat: 39.9368, lng: 32.8643, rating: 4.8, reviews: 15420,
      address: "Gozcu Sokak, Altindag", open: 8.5, close: 17, price: "$$",
      description: "One of the best archaeology museums in the region, set inside a restored Ottoman bazaar."
    },
    {
      id: "v2", name: "Anitkabir", category: "visit", type: "Monument",
      tags: ["monument", "history", "mausoleum", "museum", "culture"],
      lat: 39.9255, lng: 32.837, rating: 4.9, reviews: 48210,
      address: "Anittepe, Cankaya", open: 9, close: 17, price: "Free",
      description: "The mausoleum of Ataturk with a large ceremonial plaza and an on-site museum."
    },
    {
      id: "v3", name: "Ankara Castle", category: "visit", type: "Historic site",
      tags: ["castle", "history", "old town", "viewpoint", "walk"],
      lat: 39.941, lng: 32.864, rating: 4.6, reviews: 9320,
      address: "Ulus, Altindag", open: 8, close: 19, price: "Free",
      description: "Hilltop fortress with narrow lanes, old houses and views across the city."
    },
    {
      id: "v4", name: "Rahmi M. Koc Museum", category: "visit", type: "Museum",
      tags: ["museum", "industry", "transport", "family", "culture"],
      lat: 39.939, lng: 32.865, rating: 4.6, reviews: 5110,
      address: "Depo Sokak, Altindag", open: 10, close: 17, price: "$$",
      description: "Hands-on museum of transport, industry and communication in a historic building."
    },
    {
      id: "v5", name: "Kugulu Park", category: "visit", type: "Park",
      tags: ["park", "garden", "walk", "swans", "nature"],
      lat: 39.9031, lng: 32.8587, rating: 4.5, reviews: 6740,
      address: "Cankaya", open: 0, close: 24, price: "Free",
      description: "Calm city park with a pond, swans and shaded benches. Good for a short break."
    },
    {
      id: "v6", name: "Genclik Park", category: "visit", type: "Park",
      tags: ["park", "garden", "walk", "lake", "family"],
      lat: 39.937, lng: 32.847, rating: 4.2, reviews: 8800,
      address: "Ulus, Altindag", open: 6, close: 24, price: "Free",
      description: "Large central park with a lake, paddle boats and an old amusement area."
    }
  ];

  /* Extra route info per place. detour is how much longer the real street
     route is compared to a straight line. */
  var ROUTES = {
    e1: { via: "Along Ataturk Boulevard", detour: 1.25 },
    e2: { via: "Down Tunali Hilmi Avenue", detour: 1.2 },
    e3: { via: "Through the old town lanes", detour: 1.35 },
    e4: { via: "Along Cankiri Street", detour: 1.3 },
    e5: { via: "Through the park entrance", detour: 1.25 },
    e6: { via: "Via Kugulu Park path", detour: 1.2 },
    e7: { via: "Along Tunali Hilmi Avenue", detour: 1.3 },
    e8: { via: "Along Ataturk Boulevard", detour: 1.25 },
    s1: { via: "Along Ataturk Boulevard", detour: 1.2 },
    s2: { via: "Down Sakarya Street", detour: 1.25 },
    s3: { via: "Along Ataturk Boulevard", detour: 1.25 },
    s4: { via: "Down Tunali Hilmi Avenue", detour: 1.2 },
    s5: { via: "Through the old town lanes", detour: 1.35 },
    s6: { via: "Via Meselik Street", detour: 1.25 },
    v1: { via: "Uphill through the old town", detour: 1.4 },
    v2: { via: "Along Ataturk Boulevard then uphill", detour: 1.35 },
    v3: { via: "Uphill through the old town", detour: 1.45 },
    v4: { via: "Uphill through the old town", detour: 1.4 },
    v5: { via: "Along Tunali Hilmi Avenue", detour: 1.2 },
    v6: { via: "Along Cankiri Street", detour: 1.25 }
  };

  /* Hourly forecast for one sample day, index = hour of the day. */
  var WEATHER = (function () {
    var temps = [2, 1, 1, 0, 0, 0, 1, 2, 4, 6, 8, 9, 10, 10, 9, 8, 6, 5, 4, 3, 3, 2, 2, 2];
    var codes = [
      "clear", "clear", "clear", "clear", "clear", "clear", "clear", "partly",
      "partly", "partly", "partly", "sunny", "sunny", "sunny", "partly", "partly",
      "cloudy", "cloudy", "cloudy", "rain", "rain", "cloudy", "cloudy", "clear"
    ];
    var rain = [0, 0, 0, 0, 0, 0, 0, 5, 5, 10, 10, 5, 5, 5, 10, 15, 25, 30, 35, 60, 55, 30, 20, 5];
    var wind = [6, 6, 5, 5, 5, 5, 6, 7, 8, 10, 12, 14, 15, 15, 14, 13, 12, 11, 11, 12, 12, 10, 8, 7];
    return temps.map(function (t, h) {
      return { hour: h, tempC: t, condition: codes[h], rainChance: rain[h], windKmh: wind[h] };
    });
  })();

  var CONDITION_LABEL = {
    clear: "Clear night",
    sunny: "Sunny",
    partly: "Partly cloudy",
    cloudy: "Cloudy",
    rain: "Rain showers"
  };

  /* ---------- helpers ---------- */

  function haversineMeters(aLat, aLng, bLat, bLng) {
    var R = 6371000;
    var toRad = function (d) { return (d * Math.PI) / 180; };
    var dLat = toRad(bLat - aLat);
    var dLng = toRad(bLng - aLng);
    var s =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/ı/g, "i")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .trim();
  }

  function later(value, ms) {
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(value); }, ms || 150);
    });
  }

  function isOpenAt(place, hour) {
    return hour >= place.open && hour < place.close;
  }

  function matchesQuery(place, query) {
    var q = normalize(query);
    if (!q) { return true; }
    var haystack = normalize(
      [place.name, place.type, place.address, place.description].concat(place.tags).join(" ")
    );
    return q.split(/\s+/).every(function (word) { return haystack.indexOf(word) !== -1; });
  }

  /* ---------- public API ---------- */

  window.TourData = {
    coverage: COVERAGE,
    areaNames: AREAS.map(function (a) { return a.name; }),
    conditionLabel: CONDITION_LABEL,

    /* Resolve a typed area name to coordinates. Resolves null if unknown. */
    findArea: function (text) {
      var q = normalize(text);
      var found = null;
      if (q) {
        AREAS.forEach(function (a) {
          var n = normalize(a.name);
          if (!found && (n === q || n.indexOf(q) === 0 || q.indexOf(n) === 0)) { found = a; }
        });
      }
      return later(found ? { name: found.name, lat: found.lat, lng: found.lng } : null, 120);
    },

    /* True when a point lies inside the area the sample data covers. */
    isCovered: function (lat, lng) {
      return haversineMeters(lat, lng, COVERAGE.lat, COVERAGE.lng) <= COVERAGE.radiusKm * 1000;
    },

    /*
     * Find places near origin.
     * params: { origin: {lat, lng}, category: "eat"|"shop"|"visit", query: string, hour: 0-23 }
     * Resolves an array sorted by distance (closest first). Each item is a place
     * plus distanceMeters.
     */
    searchPlaces: function (params) {
      var origin = params.origin;
      var list = PLACES.filter(function (p) {
        return (
          p.category === params.category &&
          isOpenAt(p, params.hour) &&
          matchesQuery(p, params.query)
        );
      }).map(function (p) {
        var copy = Object.assign({}, p);
        copy.distanceMeters = Math.round(haversineMeters(origin.lat, origin.lng, p.lat, p.lng));
        return copy;
      });
      list = list.filter(function (p) { return p.distanceMeters <= 6000; });
      list.sort(function (a, b) { return a.distanceMeters - b.distanceMeters; });
      return later(list, 200);
    },

    /* Walking route from origin to a place. Resolves { distanceMeters, durationMinutes, via }. */
    getRoute: function (origin, place) {
      var info = ROUTES[place.id] || { via: "Along the main street", detour: 1.3 };
      var straight = haversineMeters(origin.lat, origin.lng, place.lat, place.lng);
      var meters = Math.round((straight * info.detour) / 10) * 10;
      var minutes = Math.max(1, Math.round(meters / 80)); /* about 4.8 km/h */
      return later({ distanceMeters: meters, durationMinutes: minutes, via: info.via }, 220);
    },

    /* Weather at a given hour of the day. Resolves { hour, tempC, condition, rainChance, windKmh }. */
    getWeather: function (hour) {
      var h = Math.min(23, Math.max(0, Math.floor(hour)));
      return later(Object.assign({}, WEATHER[h]), 180);
    }
  };
})();
