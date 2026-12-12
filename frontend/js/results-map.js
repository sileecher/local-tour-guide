/*
 * Results map for the main page.
 * Shows the starting point, the result places as numbered pins, the route to the
 * selected place and (optionally) the multi-stop route. Uses Leaflet with
 * OpenStreetMap tiles, so no extra API key is needed.
 *
 * app.js drives it through window.ResultsMap and never touches Leaflet directly.
 */
(function () {
  "use strict";

  var L = window.L;
  var map = null;
  var pinLayer = null;
  var originMarker = null;
  var routeLine = null;
  var itineraryLine = null;
  var pins = new Map(); /* place id -> { marker, index, category } */
  var onSelect = function () {};
  var labels = { origin: "Starting point" };
  var selectedId = null;
  var DEFAULT_CENTER = [39.9208, 32.8541];

  function available() {
    return Boolean(L);
  }

  function ensureMap(container) {
    if (map || !available() || !container) { return Boolean(map); }
    map = L.map(container, { zoomControl: true }).setView(DEFAULT_CENTER, 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);
    pinLayer = L.layerGroup().addTo(map);
    return true;
  }

  function pinIcon(index, category, selected) {
    var cls = "rm-pin cat-" + String(category || "eat").replace(/[^a-z-]/g, "") + (selected ? " is-selected" : "");
    var number = Number(index) + 1;
    return L.divIcon({
      className: cls,
      html: "<span>" + number + "</span>",
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
  }

  function originIcon() {
    return L.divIcon({
      className: "rm-origin",
      html: "<span></span>",
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
  }

  function isLatLng(point) {
    return Array.isArray(point) && point.length >= 2 &&
      Number.isFinite(point[0]) && Number.isFinite(point[1]);
  }

  function cleanLine(points) {
    if (!Array.isArray(points)) { return null; }
    var line = points.filter(isLatLng).map(function (p) { return [p[0], p[1]]; });
    return line.length >= 2 ? line : null;
  }

  function tooltipNode(text) {
    var node = document.createElement("span");
    node.textContent = text;
    return node;
  }

  function validPoint(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng);
  }

  window.ResultsMap = {
    isAvailable: available,

    /* container: the map element. select: called with a place id when a pin is chosen. */
    init: function (container, options) {
      onSelect = (options && options.onSelect) || onSelect;
      return ensureMap(container);
    },

    setLabels: function (next) {
      labels = Object.assign({}, labels, next);
      if (originMarker) {
        originMarker.unbindTooltip();
        originMarker.bindTooltip(tooltipNode(labels.origin), { direction: "top", offset: [0, -10] });
      }
    },

    /*
     * Redraw origin and pins.
     * data: { origin: {latitude, longitude} | null,
     *         places: [{ id, name, category, latitude, longitude }],
     *         selectedId, fit: boolean }
     */
    setData: function (data) {
      if (!map) { return; }
      map.invalidateSize();
      pinLayer.clearLayers();
      pins.clear();
      if (originMarker) { originMarker.remove(); originMarker = null; }
      selectedId = data.selectedId || null;

      var bounds = [];
      var origin = data.origin;
      if (origin && validPoint(origin.latitude, origin.longitude)) {
        originMarker = L.marker([origin.latitude, origin.longitude], {
          icon: originIcon(),
          keyboard: false,
          zIndexOffset: 500,
          title: labels.origin
        }).addTo(map);
        originMarker.bindTooltip(tooltipNode(labels.origin), { direction: "top", offset: [0, -10] });
        bounds.push([origin.latitude, origin.longitude]);
      }

      (data.places || []).forEach(function (place, index) {
        if (!validPoint(place.latitude, place.longitude)) { return; }
        var selected = place.id === selectedId;
        var marker = L.marker([place.latitude, place.longitude], {
          icon: pinIcon(index, place.category, selected),
          title: place.name,
          zIndexOffset: selected ? 1000 : 0
        });
        marker.bindTooltip(tooltipNode(place.name), { direction: "top", offset: [0, -14] });
        marker.on("click", function () { onSelect(place.id); });
        marker.addTo(pinLayer);
        pins.set(place.id, { marker: marker, index: index, category: place.category });
        bounds.push([place.latitude, place.longitude]);
      });

      if (data.fit && bounds.length) {
        if (bounds.length === 1) {
          map.setView(bounds[0], 15);
        } else {
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
        }
      }
    },

    /* Highlight one pin and bring it into view. */
    select: function (id) {
      if (!map) { return; }
      var previous = pins.get(selectedId);
      if (previous) {
        previous.marker.setIcon(pinIcon(previous.index, previous.category, false));
        previous.marker.setZIndexOffset(0);
      }
      selectedId = id;
      var current = pins.get(id);
      if (!current) { return; }
      current.marker.setIcon(pinIcon(current.index, current.category, true));
      current.marker.setZIndexOffset(1000);
      if (!map.getBounds().contains(current.marker.getLatLng())) {
        map.panTo(current.marker.getLatLng());
      }
    },

    /* Route to the selected place. Pass null to clear it. */
    setRoute: function (points, options) {
      if (!map) { return; }
      if (routeLine) { routeLine.remove(); routeLine = null; }
      var line = cleanLine(points);
      if (!line) { return; }
      routeLine = L.polyline(line, { className: "rm-route", weight: 5, opacity: 0.9 }).addTo(map);
      if (!options || options.fit !== false) {
        map.fitBounds(routeLine.getBounds(), { padding: [40, 40], maxZoom: 17 });
      }
    },

    /* Multi-stop route (mini itinerary). Pass null to clear it. */
    setItineraryRoute: function (points) {
      if (!map) { return; }
      if (itineraryLine) { itineraryLine.remove(); itineraryLine = null; }
      var line = cleanLine(points);
      if (!line) { return; }
      itineraryLine = L.polyline(line, {
        className: "rm-itinerary", weight: 4, opacity: 0.85, dashArray: "8 8"
      }).addTo(map);
    },

    /* Call after the container changes size or becomes visible. */
    refresh: function () {
      if (map) { map.invalidateSize(); }
    }
  };
})();
