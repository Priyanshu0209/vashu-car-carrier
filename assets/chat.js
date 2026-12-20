(function () {
  "use strict";
  var launch = document.querySelector(".chat-launch");
  var panel = document.querySelector(".chat-panel");
  if (!launch || !panel || !window.VCCChat) return;
  var log = panel.querySelector(".chat-log");
  var quick = panel.querySelector(".chat-quick");
  var form = panel.querySelector(".chat-form");
  var input = form.querySelector("input");
  var state = {};
  var greeted = false;
  var busy = false;

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function scrollDown() {
    requestAnimationFrame(function () { log.scrollTop = log.scrollHeight; });
  }
  function addMsg(text, who, links) {
    var div = document.createElement("div");
    div.className = "msg " + who;
    div.innerHTML = esc(text);
    var list = !links ? [] : (Object.prototype.toString.call(links) === "[object Array]" ? links : [links]);
    if (list.length) {
      var row = document.createElement("div");
      row.className = "chat-actions";
      list.forEach(function (link) {
        var a = document.createElement("a");
        a.href = link.url;
        a.textContent = link.label;
        a.className = "chat-action" + (link.kind ? " chat-action-" + link.kind : "");
        if (link.url.indexOf("http") === 0) { a.target = "_blank"; a.rel = "noopener"; }
        row.appendChild(a);
      });
      div.appendChild(row);
    }
    log.appendChild(div);
    scrollDown();
    return div;
  }
  function botReply(text) {
    if (busy) return;
    busy = true;
    var typing = addMsg("...", "bot typing");
    setTimeout(function () {
      var r;
      try { r = window.VCCChat.replyFor(text, state); }
      catch (e) { r = { text: "Sorry, something went wrong. Please call or WhatsApp us: +91 93050 32260.",
        links: [{ label: "Open WhatsApp", kind: "whatsapp", url: "https://wa.me/919305032260" },
          { label: "Call 93050 32260", kind: "call", url: "tel:+919305032260" }], state: state }; }
      state = r.state || state;
      if (r.bookingId) { try { localStorage.setItem("vcc_booking_id", r.bookingId); } catch (e) {} }
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      addMsg(r.text, "bot", r.links || r.link);
      if (state.step) quick.style.display = "none";
      busy = false;
    }, 320);
  }
  function greet() {
    if (greeted) return;
    greeted = true;
    addMsg(window.VCCChat.GREETING, "bot", window.VCCChat.GREETING_LINKS);
    window.VCCChat.QUICK.forEach(function (label) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", function () {
        addMsg(label, "user");
        botReply(label === "Book transport" ? "booking" : label);
      });
      quick.appendChild(b);
    });
  }
  function fitPanel() {
    // Keep the panel inside the visible area when the phone keyboard opens.
    if (window.visualViewport && panel.classList.contains("open")) {
      var vh = window.visualViewport.height;
      panel.style.maxHeight = Math.max(300, vh - 96) + "px";
    } else {
      panel.style.maxHeight = "";
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitPanel);
  }
  launch.addEventListener("click", function () {
    var open = panel.classList.toggle("open");
    launch.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      greet();
      fitPanel();
      // Do not pop the keyboard open on phones; let the user tap the box.
      if (window.innerWidth > 768) input.focus();
    } else {
      panel.style.maxHeight = "";
    }
  });
  panel.querySelector(".chat-close").addEventListener("click", function () {
    panel.classList.remove("open");
    panel.style.maxHeight = "";
    launch.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && panel.classList.contains("open")) {
      panel.classList.remove("open");
      launch.setAttribute("aria-expanded", "false");
    }
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    addMsg(text, "user");
    input.value = "";
    botReply(text);
  });
})();
