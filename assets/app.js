(function () {
  "use strict";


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

  // Mobile menu
  var menuBtn = document.querySelector(".menu-btn");
  var nav = document.querySelector("nav.main");
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.textContent = open ? "Close" : "Menu";
    });
    nav.addEventListener("click", function (e) {
      if (e.target && e.target.tagName === "A") {
        nav.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.textContent = "Menu";
      }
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

  // AdSense: only loads when a real publisher ID is configured in config.js.
  var cfg = window.VCC_CONFIG || {};
  if (cfg.adsensePublisherId) {
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
      encodeURIComponent(cfg.adsensePublisherId);
    s.crossOrigin = "anonymous";
    document.head.appendChild(s);
    document.querySelectorAll(".ad-slot").forEach(function (slot) {
      slot.innerHTML = '<ins class="adsbygoogle" style="display:block" data-ad-client="' +
        cfg.adsensePublisherId + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    });
  }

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

  // Share + back-to-top floating tools (left side, clear of chat launcher)
  var tools = document.createElement("div");
  tools.className = "float-tools";
  tools.innerHTML =
    '<button type="button" class="share-site" aria-label="Share this website" title="Share">' +
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
    '<circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="5.5" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/>' +
    '<path d="M8.3 10.8l7.4-4M8.3 13.2l7.4 4"/></svg></button>' +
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
      loadScript("/assets/chat-core.js?v=20261220j", function () {
        loadScript("/assets/chat.js?v=20261220j", function () {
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
