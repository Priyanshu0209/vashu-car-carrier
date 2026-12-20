// PAN-India location selection for Vashu Car Carrier enquiry forms.
//
// Free, no-key provider today: OpenStreetMap Nominatim (search + reverse
// geocode) and Leaflet + OSM tiles for the map picker (lazy-loaded only when
// the picker is opened). Google Places autocomplete needs a billed Google
// Maps API key, which the business does not have yet; when one exists, set
// googlePlacesApiKey in assets/config.js and swap searchPlaces() below for
// the Places API. "View on Google Maps" / directions links already open
// Google Maps and need no key. Free-typed locations always still work.
(function () {
  "use strict";

  var cfg = window.VCC_CONFIG || {};
  var NOMINATIM = cfg.nominatimBaseUrl || "https://nominatim.openstreetmap.org";
  var KANPUR = { lat: 26.4499, lng: 80.3319 };
  var INDIA_CENTER = { lat: 22.5, lng: 79.5 };

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function googleMapsUrl(lat, lng) {
    return "https://www.google.com/maps/search/?api=1&query=" + lat + "," + lng;
  }

  // Build a clean display value from a Nominatim result:
  // "Place, Area, City, District, State PIN" (parts de-duplicated).
  function formatPlace(item) {
    var a = (item && item.address) || {};
    var head = (item && item.name) ||
      String((item && item.display_name) || "").split(",")[0].trim();
    var city = a.city || a.town || a.village || a.municipality || a.county || "";
    var parts = [
      head,
      a.suburb || a.neighbourhood || a.quarter || "",
      a.road || "",
      city,
      a.state_district || "",
      a.state || ""
    ];
    var seen = {}, out = [];
    parts.forEach(function (p) {
      p = String(p || "").trim();
      var key = p.toLowerCase();
      if (p && !seen[key]) { seen[key] = 1; out.push(p); }
    });
    var text = out.join(", ");
    if (a.postcode && text.indexOf(a.postcode) === -1) text += " " + a.postcode;
    if (!text) text = String((item && item.display_name) || "").trim();
    return text.slice(0, 160);
  }

  function searchUrl(query) {
    return NOMINATIM + "/search?format=jsonv2&countrycodes=in&addressdetails=1" +
      "&limit=6&accept-language=en&q=" + encodeURIComponent(query);
  }

  function reverseUrl(lat, lng) {
    return NOMINATIM + "/reverse?format=jsonv2&zoom=16&addressdetails=1" +
      "&accept-language=en&lat=" + encodeURIComponent(lat) +
      "&lon=" + encodeURIComponent(lng);
  }

  // Exposed for tests / future provider swap.
  window.VCCLocation = {
    formatPlace: formatPlace,
    searchUrl: searchUrl,
    reverseUrl: reverseUrl,
    googleMapsUrl: googleMapsUrl
  };

  var inputs = document.querySelectorAll(
    'form.enquiry input[name="pickup"], form.enquiry input[name="delivery"]');
  if (!inputs.length) return;

  // ---------- Map picker modal (shared) ----------
  var modal = null, map = null, marker = null, leafletLoading = null;
  var pickerTarget = null;      // field controller that opened the picker
  var pickerPoint = null;       // {lat, lng, label}
  var pickerSearchTimer = null, pickerAbort = null;

  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletLoading) return leafletLoading;
    leafletLoading = new Promise(function (resolve, reject) {
      var cdns = ["https://unpkg.com/leaflet@1.9.4/dist/",
                  "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/"];
      (function tryCdn(i) {
        if (i >= cdns.length) { leafletLoading = null; reject(new Error("map failed to load")); return; }
        var css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = cdns[i] + "leaflet.css";
        document.head.appendChild(css);
        var js = document.createElement("script");
        js.src = cdns[i] + "leaflet.js";
        js.onload = function () { resolve(window.L); };
        js.onerror = function () { tryCdn(i + 1); };
        document.head.appendChild(js);
      })(0);
    });
    return leafletLoading;
  }

  function buildModal() {
    modal = document.createElement("div");
    modal.className = "loc-modal";
    modal.hidden = true;
    modal.innerHTML =
      '<div class="loc-modal-backdrop" data-close></div>' +
      '<div class="loc-modal-card" role="dialog" aria-modal="true" aria-label="Select location on map">' +
      '<div class="loc-modal-head"><b class="loc-modal-title">Select location</b>' +
      '<button type="button" class="loc-modal-close" aria-label="Close map">✕</button></div>' +
      '<div class="loc-modal-search"><input type="text" class="loc-modal-input" ' +
      'placeholder="Search city, area or PIN code anywhere in India" autocomplete="off" ' +
      'aria-label="Search location"><ul class="loc-suggest loc-modal-suggest" hidden></ul></div>' +
      '<div class="loc-map" aria-label="Map. Tap anywhere to drop the pin."></div>' +
      '<p class="loc-modal-status" role="status" aria-live="polite">Tap on the map to drop the pin, or search above.</p>' +
      '<div class="loc-modal-actions">' +
      '<button type="button" class="btn btn-ghost loc-current">◎ Use my current location</button>' +
      '<button type="button" class="btn loc-use" disabled>Use this location</button>' +
      "</div></div>";
    document.body.appendChild(modal);

    modal.querySelector("[data-close]").addEventListener("click", closePicker);
    modal.querySelector(".loc-modal-close").addEventListener("click", closePicker);
    modal.querySelector(".loc-use").addEventListener("click", function () {
      if (pickerTarget && pickerPoint) {
        pickerTarget.setLocation(pickerPoint.label, pickerPoint.lat, pickerPoint.lng);
      }
      closePicker();
    });
    modal.querySelector(".loc-current").addEventListener("click", useCurrentLocation);

    var searchInput = modal.querySelector(".loc-modal-input");
    var suggest = modal.querySelector(".loc-modal-suggest");
    searchInput.addEventListener("input", function () {
      clearTimeout(pickerSearchTimer);
      var q = searchInput.value.trim();
      if (q.length < 3) { suggest.hidden = true; return; }
      pickerSearchTimer = setTimeout(function () {
        fetchPlaces(q, function (items) {
          renderSuggestions(suggest, items, function (item) {
            suggest.hidden = true;
            searchInput.value = formatPlace(item);
            setPickerPoint(parseFloat(item.lat), parseFloat(item.lon), formatPlace(item), true);
          });
        }, "picker");
      }, 350);
    });
    document.addEventListener("keydown", function (e) {
      if (!modal.hidden && e.key === "Escape") closePicker();
    });
  }

  function pickerStatus(text) {
    if (modal) modal.querySelector(".loc-modal-status").textContent = text;
  }

  function setPickerPoint(lat, lng, label, pan) {
    pickerPoint = { lat: lat, lng: lng, label: label };
    if (marker) marker.setLatLng([lat, lng]);
    if (map && pan) map.setView([lat, lng], Math.max(map.getZoom(), 12));
    var useBtn = modal.querySelector(".loc-use");
    useBtn.disabled = !label;
    pickerStatus(label ? "📍 " + label : "Finding address for this pin…");
  }

  function reverseGeocode(lat, lng) {
    pickerStatus("Finding address for this pin…");
    fetch(reverseUrl(lat, lng), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (item) {
        var label = formatPlace(item) || (lat.toFixed(5) + ", " + lng.toFixed(5));
        setPickerPoint(lat, lng, label, false);
      })
      .catch(function () {
        setPickerPoint(lat, lng, lat.toFixed(5) + ", " + lng.toFixed(5), false);
      });
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      pickerStatus("Location is not available on this device. Please search or tap the map.");
      return;
    }
    pickerStatus("Getting your current location…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      setPickerPoint(lat, lng, "", true);
      reverseGeocode(lat, lng);
    }, function () {
      pickerStatus("Could not get your location. Please allow location access, or search / tap the map.");
    }, { timeout: 10000 });
  }

  function openPicker(controller) {
    pickerTarget = controller;
    if (!modal) buildModal();
    modal.hidden = false;
    document.body.classList.add("loc-modal-open");
    modal.querySelector(".loc-modal-title").textContent =
      "Select " + controller.label.toLowerCase() + " on map";
    var start = controller.coords() || null;
    pickerPoint = start
      ? { lat: start.lat, lng: start.lng, label: controller.input.value }
      : null;
    modal.querySelector(".loc-use").disabled = !pickerPoint;
    pickerStatus(pickerPoint
      ? "📍 " + pickerPoint.label
      : "Tap on the map to drop the pin, or search above.");
    modal.querySelector(".loc-modal-input").value = "";
    modal.querySelector(".loc-modal-suggest").hidden = true;

    loadLeaflet().then(function (L) {
      var el = modal.querySelector(".loc-map");
      if (!map) {
        map = L.map(el).setView(
          start ? [start.lat, start.lng] : [INDIA_CENTER.lat, INDIA_CENTER.lng],
          start ? 12 : 5);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
        }).addTo(map);
        marker = L.marker(start ? [start.lat, start.lng] : [KANPUR.lat, KANPUR.lng], {
          draggable: true,
          icon: L.divIcon({ className: "loc-pin", html: "📍", iconSize: [30, 30], iconAnchor: [15, 28] })
        }).addTo(map);
        map.on("click", function (e) {
          setPickerPoint(e.latlng.lat, e.latlng.lng, "", false);
          reverseGeocode(e.latlng.lat, e.latlng.lng);
        });
        marker.on("dragend", function () {
          var p = marker.getLatLng();
          setPickerPoint(p.lat, p.lng, "", false);
          reverseGeocode(p.lat, p.lng);
        });
      } else if (start) {
        map.setView([start.lat, start.lng], 12);
        marker.setLatLng([start.lat, start.lng]);
      } else {
        map.setView([INDIA_CENTER.lat, INDIA_CENTER.lng], 5);
        marker.setLatLng([KANPUR.lat, KANPUR.lng]);
      }
      setTimeout(function () { map.invalidateSize(); }, 60);
    }).catch(function () {
      pickerStatus("Map could not load. Please search your location above, or type it in the form.");
    });
    modal.querySelector(".loc-modal-input").focus();
  }

  function closePicker() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove("loc-modal-open");
    if (pickerTarget) pickerTarget.mapBtn.focus();
  }

  // ---------- Shared place search ----------
  var aborts = {};
  function fetchPlaces(query, done, slot) {
    if (aborts[slot]) aborts[slot].abort();
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    aborts[slot] = ctrl;
    fetch(searchUrl(query), {
      headers: { Accept: "application/json" },
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.json(); })
      .then(function (items) { done(Array.isArray(items) ? items : []); })
      .catch(function (err) {
        if (err && err.name === "AbortError") return; // stale request
        done(null); // network/provider unavailable, distinct from "no match"
      });
  }

  function renderSuggestions(list, items, onPick) {
    list.innerHTML = "";
    if (!items || !items.length) {
      list.innerHTML = '<li class="loc-suggest-empty">' + (items
        ? "No match found — you can still type the location yourself."
        : "Location search is unavailable right now — type the location yourself, or select it on the map.") + "</li>";
      list.hidden = false;
      return;
    }
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.setAttribute("role", "option");
      li.tabIndex = -1;
      li.innerHTML = "📍 " + esc(formatPlace(item));
      li.addEventListener("mousedown", function (e) { e.preventDefault(); onPick(item); });
      list.appendChild(li);
    });
    list.hidden = false;
  }

  // ---------- Enhance each pickup / delivery field ----------
  inputs.forEach(function (input, idx) {
    var field = input.closest(".field") || input.parentNode;
    var name = input.name; // pickup | delivery
    var label = name === "pickup" ? "Pickup location" : "Delivery location";

    input.setAttribute("autocomplete", "off");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-autocomplete", "list");
    if (!input.placeholder || /e\.g\./.test(input.placeholder)) {
      input.placeholder = name === "pickup"
        ? "Search city, area or PIN — e.g. Kanpur"
        : "Search city, area or PIN — e.g. Delhi";
    }

    var wrap = document.createElement("div");
    wrap.className = "loc-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    var mapBtn = document.createElement("button");
    mapBtn.type = "button";
    mapBtn.className = "loc-map-btn";
    mapBtn.textContent = "🗺 Select on map";
    mapBtn.setAttribute("aria-label", "Select " + label.toLowerCase() + " on map");
    wrap.appendChild(mapBtn);

    var list = document.createElement("ul");
    list.className = "loc-suggest";
    list.id = "loc-suggest-" + idx;
    list.setAttribute("role", "listbox");
    list.hidden = true;
    wrap.appendChild(list);
    input.setAttribute("aria-controls", list.id);

    var detail = document.createElement("p");
    detail.className = "loc-detail";
    detail.hidden = true;
    field.appendChild(detail);

    var latInput = document.createElement("input");
    latInput.type = "hidden"; latInput.name = name + "Lat";
    var lngInput = document.createElement("input");
    lngInput.type = "hidden"; lngInput.name = name + "Lng";
    field.appendChild(latInput);
    field.appendChild(lngInput);

    var controller = {
      input: input,
      mapBtn: mapBtn,
      label: label,
      coords: function () {
        var lat = parseFloat(latInput.value), lng = parseFloat(lngInput.value);
        return (isFinite(lat) && isFinite(lng)) ? { lat: lat, lng: lng } : null;
      },
      setLocation: function (text, lat, lng) {
        input.value = text;
        latInput.value = Number(lat).toFixed(6);
        lngInput.value = Number(lng).toFixed(6);
        detail.innerHTML = "📍 <b>" + esc(text) + '</b> · <a href="' +
          googleMapsUrl(latInput.value, lngInput.value) +
          '" target="_blank" rel="noopener">View on Google Maps</a>';
        detail.hidden = false;
        hideList();
      },
      clearLocation: function () {
        latInput.value = ""; lngInput.value = "";
        detail.hidden = true; detail.innerHTML = "";
      }
    };

    var timer = null, active = -1, currentItems = [];
    function hideList() {
      list.hidden = true; active = -1;
      input.setAttribute("aria-expanded", "false");
    }
    function pick(item) {
      controller.setLocation(formatPlace(item),
        parseFloat(item.lat), parseFloat(item.lon));
      input.focus();
    }

    input.addEventListener("input", function () {
      // Free-typed text no longer matches the picked pin: drop stale coords.
      if (controller.coords()) controller.clearLocation();
      clearTimeout(timer);
      var q = input.value.trim();
      if (q.length < 3) { hideList(); return; }
      timer = setTimeout(function () {
        fetchPlaces(q, function (items) {
          currentItems = items || [];
          renderSuggestions(list, items, pick);
          input.setAttribute("aria-expanded", "true");
        }, "field-" + idx);
      }, 350);
    });

    input.addEventListener("keydown", function (e) {
      if (list.hidden) return;
      var options = list.querySelectorAll('li[role="option"]');
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        active = e.key === "ArrowDown"
          ? Math.min(active + 1, options.length - 1)
          : Math.max(active - 1, 0);
        options.forEach(function (o, i) {
          o.classList.toggle("loc-suggest-on", i === active);
        });
      } else if (e.key === "Enter" && active >= 0 && currentItems[active]) {
        e.preventDefault();
        pick(currentItems[active]);
      } else if (e.key === "Escape") {
        hideList();
      }
    });

    input.addEventListener("blur", function () {
      setTimeout(hideList, 150);
    });

    mapBtn.addEventListener("click", function () { openPicker(controller); });

    var form = input.closest("form");
    if (form) {
      form.addEventListener("reset", function () {
        setTimeout(function () { controller.clearLocation(); hideList(); }, 0);
      });
    }
  });
})();
