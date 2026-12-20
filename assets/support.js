// Complaint + callback forms on the Support page.
// Validates, asks the backend API, and hands off to WhatsApp/email.
// If the API is unreachable, builds the same links in the browser so
// no complaint or callback request is lost.
(function () {
  "use strict";
  var WA = "919305032260";
  var EMAIL = "vashucarcarrier@gmail.com";

  function validMobile(m) {
    return /^[6-9]\d{9}$/.test(String(m || "").replace(/[\s+-]/g, "").replace(/^91(?=\d{10}$)/, ""));
  }
  function show(el, kind, html) {
    if (!el) return;
    el.className = "form-status " + kind;
    el.innerHTML = html;
  }
  function formData(form) {
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
    return data;
  }

  // ---- Complaint form ----
  var complaint = document.querySelector("form.complaint-form");
  if (complaint) {
    var cStatus = complaint.querySelector(".form-status");
    complaint.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = formData(complaint);
      if (!data.name || data.name.length < 2) { show(cStatus, "err", "Please enter your name."); return; }
      if (!validMobile(data.mobile)) { show(cStatus, "err", "Please enter a correct 10-digit mobile number."); return; }
      if (!data.details || data.details.length < 10) { show(cStatus, "err", "Please describe the problem in a few words."); return; }

      function links(waUrl, mailUrl, complaintId) {
        show(cStatus, "ok",
          (complaintId && window.VCC_idBox ? window.VCC_idBox("Your Complaint ID", complaintId) : "") +
          "Your complaint is ready. Please send it so our team can contact you:<br>" +
          '<a class="btn btn-wa" href="' + waUrl + '" target="_blank" rel="noopener">Send complaint on WhatsApp</a> ' +
          '<a class="btn btn-email" href="' + mailUrl + '">Send by Email</a>');
        cStatus.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      function fallback() {
        var cid = window.VCC_makeId ? window.VCC_makeId("VCC-CMP") : "";
        var lines = ["Customer complaint — Vashu Car Carrier website",
          "Complaint ID: " + cid,
          ...(data.bookingId ? ["Booking ID: " + data.bookingId.toUpperCase()] : []),
          "Name: " + data.name, "Mobile: " + data.mobile,
          "Service: " + data.service, "Complaint type: " + data.type];
        if (data.route) lines.push("Route: " + data.route);
        if (data.date) lines.push("Booking date: " + data.date);
        lines.push("Details: " + data.details, "Please contact me about this.");
        var text = lines.join("\n");
        links("https://wa.me/" + WA + "?text=" + encodeURIComponent(text),
          "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Customer complaint — " + data.type) +
          "&body=" + encodeURIComponent(text), cid);
      }
      fetch("/api/complaint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.ok && res.whatsappUrl) links(res.whatsappUrl, res.mailtoUrl, res.complaintId);
        else if (res && res.error) show(cStatus, "err", res.error);
        else fallback();
      }).catch(fallback);
    });
  }

  // ---- Callback request ----
  var callback = document.querySelector("form.callback-form");
  if (callback) {
    var bStatus = callback.querySelector(".form-status");
    callback.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = formData(callback);
      if (!data.name || data.name.length < 2) { show(bStatus, "err", "Please enter your name."); return; }
      if (!validMobile(data.mobile)) { show(bStatus, "err", "Please enter a correct 10-digit mobile number."); return; }
      var cbId = window.VCC_makeId ? window.VCC_makeId("VCC-CB") : "";
      var text = "Hello Vashu Car Carrier, please call me back.\nCallback ID: " + cbId + "\nName: " + data.name +
        "\nMobile: " + data.mobile + "\nService: " + (data.service || "Transport");
      var url = "https://wa.me/" + WA + "?text=" + encodeURIComponent(text);
      show(bStatus, "ok",
        (cbId && window.VCC_idBox ? window.VCC_idBox("Your Callback ID", cbId) : "") +
        'Almost done — tap to send your callback request:<br>' +
        '<a class="btn btn-wa" href="' + url + '" target="_blank" rel="noopener">Send on WhatsApp</a> ' +
        '<a class="btn btn-call" href="tel:+919305032260">Or call us now</a>');
      bStatus.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
})();

  // Track section: prefill saved Booking ID, update WhatsApp button
  var idInput = document.getElementById("my-booking-id");
  var trackBtn = document.getElementById("track-wa-btn");
  if (idInput && trackBtn) {
    try {
      var saved = localStorage.getItem("vcc_booking_id");
      if (saved && !idInput.value) idInput.value = saved;
    } catch (e) {}
    function refreshTrack() {
      var id = idInput.value.trim().toUpperCase();
      var msg = "Hello Vashu Car Carrier, meri booking ka update chahiye." +
        (id ? "\nBooking ID: " + id : "");
      trackBtn.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);
    }
    idInput.addEventListener("input", refreshTrack);
    refreshTrack();
  }
  var complaintIdField = document.getElementById("c-booking-id");
  if (complaintIdField) {
    try {
      var savedId = localStorage.getItem("vcc_booking_id");
      if (savedId && !complaintIdField.value) complaintIdField.value = savedId;
    } catch (e) {}
  }
})();
