(function () {
  "use strict";
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function stars(n) {
    n = Math.max(0, Math.min(5, Number(n) || 0));
    return "★".repeat(n) + "☆".repeat(5 - n);
  }

  // Render approved reviews from assets/reviews.json
  var box = document.getElementById("approved-reviews");
  if (box) {
    fetch("/api/review?action=list")
      .then(function (r) { return r.json(); })
      .then(function (d) { return d.reviews || []; })
      .catch(function () { return fetch("/assets/reviews.json").then(function (r) { return r.json(); }); })
      .then(function (reviews) {
        if (!Array.isArray(reviews) || reviews.length === 0) {
          box.innerHTML =
            '<div class="empty-reviews"><p style="margin:0 0 .6rem"><b>No reviews published yet.</b></p>' +
            "<p style=\"margin:0\">Moved with us recently? Be the first to share your experience. " +
            'You can also find us on <a href="https://www.indiamart.com/proddetail/transporters-for-bikes-24217475548.html" target="_blank" rel="noopener">IndiaMART</a> and ' +
            '<a href="https://www.sulekha.com/packers-and-movers/barra-kanpur" target="_blank" rel="noopener">Sulekha</a>.</p></div>';
          return;
        }
        box.innerHTML = '<div class="cards">' + reviews.map(function (r) {
          return '<article class="review-card"><div class="stars" aria-label="' + esc(r.rating) + ' out of 5 stars">' +
            stars(r.rating) + "</div><p>“" + esc(r.text) + "”</p>" +
            '<p class="review-meta"><b>' + esc(r.name) + "</b> · " + esc(r.city) +
            (r.service ? " · " + esc(r.service) : "") +
            (r.route ? "<br>" + esc(r.route) : "") + "</p></article>";
        }).join("") + "</div>";
      })
      .catch(function () {
        box.innerHTML = '<div class="empty-reviews">Reviews could not be loaded right now.</div>';
      });
  }

  // Review form -> API -> owner approval on WhatsApp
  var form = document.querySelector("form.review-form");
  if (!form) return;
  var status = form.querySelector(".form-status");
  var button = form.querySelector('button[type="submit"]');
  var ratingInput = form.querySelector('input[name="rating"]');
  var picker = form.querySelector(".star-picker");
  if (picker && ratingInput) {
    picker.querySelectorAll("button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ratingInput.value = btn.dataset.value;
        picker.querySelectorAll("button").forEach(function (b) {
          b.classList.toggle("on", Number(b.dataset.value) <= Number(btn.dataset.value));
          b.setAttribute("aria-checked", b === btn ? "true" : "false");
        });
      });
    });
  }
  function show(kind, html) {
    status.className = "form-status " + kind;
    status.innerHTML = html;
  }
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
    if (!data.rating) { show("err", "Please choose a star rating."); return; }
    button.disabled = true;
    button.textContent = "Submitting...";
    fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (res) { return res.json().then(function (b) { return { ok: res.ok, body: b }; }); })
      .then(function (result) {
        if (!result.ok || !result.body.ok) throw new Error(result.body.error || "Could not submit. Please try again.");
        show("ok",
          (result.body.reviewId && window.VCC_idBox ? window.VCC_idBox("Your Review ID", result.body.reviewId) : "") +
          "Thank you, " + esc(data.name) + ". Your review is <b>submitted for approval</b> and will appear here once approved. " +
          (result.body.whatsappUrl
            ? '<a href="' + result.body.whatsappUrl + '" target="_blank" rel="noopener"><b>Tap here to send it to us on WhatsApp</b></a> so we can approve it faster.'
            : ""));
        if (result.body.whatsappUrl) window.open(result.body.whatsappUrl, "_blank", "noopener");
        form.reset();
        if (picker) picker.querySelectorAll("button").forEach(function (b) { b.classList.remove("on"); });
      })
      .catch(function (err) { show("err", esc(err.message)); })
      .finally(function () {
        button.disabled = false;
        button.textContent = "Submit Review for Approval";
      });
  });
})();
