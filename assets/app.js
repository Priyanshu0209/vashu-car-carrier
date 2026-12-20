(function () {
  "use strict";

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
            "Thank you, " + escapeHtml(data.name) + ". Your enquiry is ready. " +
            '<a href="' + result.body.whatsappUrl + '" target="_blank" rel="noopener"><b>Tap here to send it on WhatsApp</b></a>' +
            " and we will reply with your price. You can also call <a href=\"tel:+919305032260\">+91 93050 32260</a>.");
          window.open(result.body.whatsappUrl, "_blank", "noopener");
          form.reset();
        })
        .catch(function (err) {
          // Fallback: build the WhatsApp link in the browser so the enquiry is never lost.
          var text = buildText(data);
          var url = "https://wa.me/" + (cfg.whatsappNumber || "919305032260") + "?text=" + encodeURIComponent(text);
          show("err",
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
})();
