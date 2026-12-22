(function () {
  "use strict";

  // Google Analytics 4 — counts visitors/pages on the live domain only,
  // so local previews never pollute the numbers.
  (function loadAnalytics() {
    var id = (window.VCC_CONFIG || {}).gaMeasurementId;
    if (!id || !/(^|\.)vashucarcarrier\.in$/.test(location.hostname)) return;
    var tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(tag);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", id);
  })();


  // Unique Booking ID (client-side twin of the server format), e.g. VCC-261220-K7M4P9
  var ID_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  window.VCC_makeId = function (prefix) {
    var d = new Date();
    var ymd = String(d.getFullYear()).slice(2) +
      ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
    var rand = "";
    var bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < 6; j++) rand += ID_CHARS[bytes[j] % ID_CHARS.length];
    return prefix + "-" + ymd + "-" + rand;
  };
  window.VCC_idBox = function (label, id) {
    try { localStorage.setItem("vcc_booking_id", id); } catch (e) {}
    return '<span class="booking-id-box">' + label + ': <b class="booking-id">' + id + '</b> ' +
      '<button type="button" class="copy-id" data-copy-id="' + id + '">Copy</button><br>' +
      "Save this ID — quote it on call/WhatsApp for updates or complaint.</span><br>";
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-copy-id]") : null;
    if (!b) return;
    var id = b.getAttribute("data-copy-id");
    function done() { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(id).then(done).catch(done);
    } else {
      var ta = document.createElement("textarea");
      ta.value = id; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (err) {}
      document.body.removeChild(ta); done();
    }
  });

  // Mobile menu — top sheet sliding down from under the header, card links.
  // Built from the existing desktop nav so pages need no extra markup.
  var menuBtn = document.querySelector(".menu-btn");
  var nav = document.querySelector("nav.main");
  if (menuBtn && nav) {
    var ICONS = {
      "/": '<path d="M4 11l8-7 8 7v9h-6v-6H10v6H4z"/>',
      "/car-transport": '<path d="M4 16l1.6-5.2A2 2 0 0 1 7.5 9.4h9a2 2 0 0 1 1.9 1.4L20 16M4 16h16M4 16v3h2.5M20 16v3h-2.5M7 19a1.8 1.8 0 1 0 0-.01M17 19a1.8 1.8 0 1 0 0-.01M9.5 12.5h5"/>',
      "/pet-transfer": '<circle cx="7" cy="8" r="1.8"/><circle cx="12" cy="5.5" r="1.8"/><circle cx="17" cy="8" r="1.8"/><path d="M12 11c3 0 5.5 2.4 5.5 5 0 1.8-1.4 3-3.2 3-1 0-1.5-.4-2.3-.4s-1.3.4-2.3.4C7.9 19 6.5 17.8 6.5 16c0-2.6 2.5-5 5.5-5z"/>',
      "/household-shifting": '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
      "/routes": '<circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/><path d="M8 17.5C12 15 8 10 15.8 6.6" stroke-dasharray="3.2 3"/>',
      "/reviews": '<path d="M12 4l2.3 4.9 5.4.7-4 3.7 1 5.3-4.7-2.6-4.7 2.6 1-5.3-4-3.7 5.4-.7z"/>',
      "/about": '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.01"/>',
      "/contact": '<path d="M5 4h4l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v4a1.8 1.8 0 0 1-2 1.8C10.5 20 4 13.5 3.2 6A1.8 1.8 0 0 1 5 4z"/>'
    };
    var linksHtml = "";
    nav.querySelectorAll("a").forEach(function (a) {
      var href = a.getAttribute("href");
      var active = a.getAttribute("aria-current") === "page";
      linksHtml += '<a class="drawer-link' + (active ? " active" : "") + '" href="' + href + '"' +
        (active ? ' aria-current="page"' : "") + '><span class="drawer-ico" aria-hidden="true">' +
        '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        (ICONS[href] || ICONS["/about"]) + '</svg></span><span class="drawer-label">' + a.textContent.trim() +
        '</span><span class="drawer-arrow" aria-hidden="true">›</span></a>';
    });
    var overlay = document.createElement("div");
    overlay.className = "menu-overlay";
    overlay.setAttribute("aria-hidden", "true");
    var drawer = document.createElement("aside");
    drawer.className = "menu-drawer";
    drawer.setAttribute("aria-label", "Menu");
    drawer.setAttribute("aria-hidden", "true");
    drawer.innerHTML =
      '<nav class="drawer-links" aria-label="Mobile">' + linksHtml + "</nav>" +
      '<div class="drawer-foot"><a class="btn btn-call" href="tel:+919305032260">Call Now</a>' +
      '<a class="btn btn-wa" href="https://wa.me/919305032260?text=Hello%20Vashu%20Car%20Carrier%2C%20I%20want%20a%20price%20quote." target="_blank" rel="noopener">WhatsApp</a>' +
      '<p>24/7 enquiry · +91 93050 32260</p></div>';
    document.body.appendChild(overlay);
    document.body.appendChild(drawer);
    var header = document.querySelector("header.site");

    function placeSheet() {
      // Anchor the sheet right under the sticky header, whatever its height.
      var h = header ? header.getBoundingClientRect().bottom : 72;
      document.documentElement.style.setProperty("--menu-top", Math.round(h) + "px");
    }
    placeSheet();
    window.addEventListener("resize", placeSheet);

    function setMenu(open) {
      if (open) placeSheet();
      document.body.classList.toggle("menu-open", open);
      drawer.classList.toggle("open", open);
      overlay.classList.toggle("open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      menuBtn.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Menu");
    }
    menuBtn.addEventListener("click", function () {
      setMenu(!drawer.classList.contains("open"));
    });
    overlay.addEventListener("click", function () { setMenu(false); });
    drawer.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer.classList.contains("open")) setMenu(false);
    });
  }

  // Prefetch internal pages the moment a finger/mouse touches a link,
  // so moving between sections feels instant on phones.
  var prefetched = {};
  function prefetch(href) {
    if (!href || prefetched[href]) return;
    prefetched[href] = 1;
    var l = document.createElement("link");
    l.rel = "prefetch";
    l.href = href;
    document.head.appendChild(l);
  }
  document.querySelectorAll('nav.main a[href^="/"], .brand[href^="/"]').forEach(function (a) {
    var href = a.getAttribute("href");
    a.addEventListener("touchstart", function () { prefetch(href); }, { passive: true });
    a.addEventListener("pointerenter", function () { prefetch(href); });
    a.addEventListener("focus", function () { prefetch(href); });
  });

  // Current year in footer
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });


  // Route cards: click fills pickup/delivery in the enquiry form.
  function fillRouteForm(pickup, delivery, scroll) {
    document.querySelectorAll("form.enquiry").forEach(function (form) {
      var p = form.querySelector('[name="pickup"]');
      var d = form.querySelector('[name="delivery"]');
      if (p && pickup) p.value = pickup;
      if (d && delivery) d.value = delivery;
      ["pickupLat","pickupLng","deliveryLat","deliveryLng"].forEach(function (n) {
        var h = form.querySelector('[name="' + n + '"]');
        if (h) h.value = "";
      });
      form.querySelectorAll(".loc-detail").forEach(function (el) {
        el.hidden = true; el.innerHTML = "";
      });
    });
    var card = document.getElementById("enquiry");
    if (card && scroll) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
      card.classList.add("route-flash");
      setTimeout(function () { card.classList.remove("route-flash"); }, 2200);
      var name = card.querySelector('[name="name"]');
      if (name) setTimeout(function () { name.focus({ preventScroll: true }); }, 650);
    }
  }
  document.querySelectorAll("a[data-route-pickup]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var pickup = a.getAttribute("data-route-pickup") || "";
      var delivery = a.getAttribute("data-route-delivery") || "";
      fillRouteForm(pickup, delivery, true);
      try {
        var url = pickup && delivery
          ? location.pathname + "?pickup=" + encodeURIComponent(pickup) +
            "&delivery=" + encodeURIComponent(delivery) + "#enquiry"
          : location.pathname + "#enquiry";
        history.replaceState(null, "", url);
      } catch (err) {}
    });
  });
  try {
    var routeParams = new URLSearchParams(location.search);
    var qPickup = (routeParams.get("pickup") || "").slice(0, 80);
    var qDelivery = (routeParams.get("delivery") || "").slice(0, 80);
    if (qPickup || qDelivery) {
      fillRouteForm(qPickup, qDelivery, location.hash === "#enquiry");
    }
  } catch (err) {}

  // Enquiry forms -> backend API -> WhatsApp deep link
  document.querySelectorAll("form.enquiry").forEach(function (form) {
    var status = form.querySelector(".form-status");
    var button = form.querySelector('button[type="submit"]');

    function show(kind, html) {
      if (!status) return;
      status.className = "form-status " + kind;
      status.innerHTML = html;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = {};
      new FormData(form).forEach(function (value, key) { data[key] = String(value).trim(); });

      if (!/^[6-9]\d{9}$/.test((data.mobile || "").replace(/[\s+]/g, "").replace(/^91/, ""))) {
        show("err", "Please enter a correct 10-digit mobile number.");
        return;
      }

      button.disabled = true;
      button.textContent = "Sending...";
      show("", "");

      fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      })
        .then(function (res) {
          return res.json().then(function (body) { return { ok: res.ok, body: body }; });
        })
        .then(function (result) {
          if (!result.ok || !result.body.ok) {
            throw new Error(result.body.error || "Something went wrong. Please call or WhatsApp us.");
          }
          show("ok",
            (result.body.bookingId ? window.VCC_idBox("Your Booking ID", result.body.bookingId) : "") +
            "Thank you, " + escapeHtml(data.name) + ". Your enquiry is ready. " +
            '<a href="' + result.body.whatsappUrl + '" target="_blank" rel="noopener"><b>Tap here to send it on WhatsApp</b></a>' +
            " and we will reply with your price. You can also call <a href=\"tel:+919305032260\">+91 93050 32260</a>.");
          window.open(result.body.whatsappUrl, "_blank", "noopener");
          form.reset();
        })
        .catch(function (err) {
          // Fallback: build the WhatsApp link in the browser so the enquiry is never lost.
          data.bookingId = window.VCC_makeId("VCC");
          var text = buildText(data);
          var url = "https://wa.me/" + (cfg.whatsappNumber || "919305032260") + "?text=" + encodeURIComponent(text);
          show("err",
            window.VCC_idBox("Your Booking ID", data.bookingId) +
            escapeHtml(err.message) +
            ' <a href="' + url + '" target="_blank" rel="noopener"><b>Send your enquiry on WhatsApp instead</b></a>.');
        })
        .finally(function () {
          button.disabled = false;
          button.textContent = "Get My Price on WhatsApp";
        });
    });
  });

  function buildText(d) {
    var lines = [
      "Hello Vashu Car Carrier, I want a price quote.",
      "Booking ID: " + (d.bookingId || ""),
      "Name: " + (d.name || ""),
      "Mobile: " + (d.mobile || ""),
      "Service: " + (d.service || ""),
      "Pickup location: " + (d.pickup || ""),
      "Delivery location: " + (d.delivery || "")
    ];
    if (d.pickupLat && d.pickupLng) {
      lines.push("Pickup on Google Maps: https://www.google.com/maps/search/?api=1&query=" +
        d.pickupLat + "," + d.pickupLng);
    }
    if (d.deliveryLat && d.deliveryLng) {
      lines.push("Delivery on Google Maps: https://www.google.com/maps/search/?api=1&query=" +
        d.deliveryLat + "," + d.deliveryLng);
    }
    if (d.date) lines.push("Preferred date: " + d.date);
    if (d.details) lines.push("Details: " + d.details);
    return lines.join("\n");
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Back-to-top floating tool (left side, clear of chat launcher)
  var tools = document.createElement("div");
  tools.className = "float-tools";
  tools.innerHTML =
    '<button type="button" class="to-top" aria-label="Back to top" title="Back to top">' +
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">' +
    '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/></svg></button>';
  document.body.appendChild(tools);
  var toTop = tools.querySelector(".to-top");
  window.addEventListener("scroll", function () {
    if (window.scrollY > 600) toTop.classList.add("show"); else toTop.classList.remove("show");
  }, { passive: true });
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  function shareSite() {
    var data = { title: "Vashu Car Carrier",
      text: "Car transport, bike transport, pet transfer and household shifting anywhere in India. Call/WhatsApp +91 93050 32260 (24/7).",
      url: "https://vashucarcarrier.in/" };
    if (navigator.share) { navigator.share(data).catch(function () {}); }
    else {
      window.open("https://wa.me/?text=" + encodeURIComponent(data.text + " " + data.url),
        "_blank", "noopener");
    }
  }
  document.querySelectorAll(".share-site").forEach(function (b) {
    b.addEventListener("click", shareSite);
  });

  // Lazy chatbot: chat-core.js + chat.js load only when the user taps
  // "Chat with us" (or touches/hovers the button), so pages like Terms and
  // Privacy open without downloading ~34KB of chat code.
  var chatLaunch = document.querySelector(".chat-launch");
  if (chatLaunch) {
    var chatState = 0; // 0 idle, 1 loading, 2 ready
    var chatLabel = chatLaunch.innerHTML;
    function loadScript(src, done) {
      var sc = document.createElement("script");
      sc.src = src; sc.onload = done; sc.onerror = done;
      document.body.appendChild(sc);
    }
    function loadChat(openAfter) {
      if (chatState === 2) { if (openAfter) chatLaunch.click(); return; }
      if (chatState === 1) return;
      chatState = 1;
      if (openAfter) chatLaunch.innerHTML = '<span class="chat-dot" aria-hidden="true"></span>Loading chat\u2026';
      loadScript("/assets/chat-core.js?v=20261220p", function () {
        loadScript("/assets/chat.js?v=20261220k", function () {
          chatState = 2;
          chatLaunch.innerHTML = chatLabel;
          if (openAfter) chatLaunch.click();
        });
      });
    }
    chatLaunch.addEventListener("click", function (e) {
      if (chatState !== 2) { e.preventDefault(); e.stopImmediatePropagation(); loadChat(true); }
    }, true);
    chatLaunch.addEventListener("touchstart", function () { loadChat(false); }, { passive: true });
    chatLaunch.addEventListener("pointerenter", function () { loadChat(false); });
  }

  // Click-to-load Google Maps facades (contact page): no iframe, and no
  // Google download, until the user taps "Tap to load map".
  document.querySelectorAll("[data-map-src]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.title = btn.getAttribute("data-map-title") || "Map";
      f.src = btn.getAttribute("data-map-src");
      f.loading = "lazy";
      f.setAttribute("allowfullscreen", "");
      f.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
      btn.parentNode.replaceChild(f, btn);
    });
  });
})();
