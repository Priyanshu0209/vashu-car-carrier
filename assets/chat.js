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

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function addMsg(text, who, link) {
    var div = document.createElement("div");
    div.className = "msg " + who;
    div.innerHTML = esc(text);
    if (link) {
      var a = document.createElement("a");
      a.href = link.url;
      a.textContent = link.label;
      if (link.url.indexOf("http") === 0) { a.target = "_blank"; a.rel = "noopener"; }
      div.appendChild(document.createElement("br"));
      div.appendChild(a);
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }
  function botReply(text) {
    var r = window.VCCChat.replyFor(text, state);
    state = r.state || state;
    addMsg(r.text, "bot", r.link);
  }
  function greet() {
    if (greeted) return;
    greeted = true;
    addMsg("Namaste! Main Vashu Car Carrier ka chat assistant hoon (automatic replies). " +
      "Car, bike, pet ya household shifting — price aur booking me main madad kar dunga. " +
      "Insaan se baat karni ho to call/WhatsApp 24/7 open hai: +91 93050 32260.", "bot");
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
  launch.addEventListener("click", function () {
    var open = panel.classList.toggle("open");
    launch.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) { greet(); input.focus(); }
  });
  panel.querySelector(".chat-close").addEventListener("click", function () {
    panel.classList.remove("open");
    launch.setAttribute("aria-expanded", "false");
    launch.focus();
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
