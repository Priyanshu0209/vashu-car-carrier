// Rule-based chat assistant logic for Vashu Car Carrier.
// Answers only with real business facts. No invented prices or claims.
(function (root) {
  "use strict";
  var WA_NUMBER = "919305032260";
  var PHONE = "+91 93050 32260";
  var PHONE2 = "+91 88999 96680";

  var QUICK = ["Get price", "Book transport", "Pet transfer", "House shifting", "Talk on WhatsApp", "Call now"];

  function waLink(text) {
    return "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(text);
  }

  function has(t, words) {
    return words.some(function (w) { return t.indexOf(w) !== -1; });
  }

  // state: {step, service, pickup, delivery}
  function replyFor(rawText, state) {
    state = state || {};
    var t = String(rawText || "").toLowerCase().trim();

    if (state.step === "pickup") {
      state.pickup = rawText.trim();
      state.step = "delivery";
      return { text: "Pickup city: " + state.pickup + ". Ab delivery city bata dijiye — kahan bhejna hai?", state: state };
    }
    if (state.step === "delivery") {
      state.delivery = rawText.trim();
      state.step = null;
      var summary = "Hello Vashu Car Carrier, I want a price quote.\nService: " +
        (state.service || "Transport") + "\nPickup city: " + state.pickup +
        "\nDelivery city: " + state.delivery;
      return {
        text: "Perfect. " + (state.service || "Transport") + ": " + state.pickup + " → " + state.delivery +
          ".\nPrice distance ke hisaab se hota hai, isliye exact price hum WhatsApp/call par confirm karte hain. " +
          "Neeche button dabaiye, aapki details WhatsApp me ready milengi.",
        link: { label: "Send on WhatsApp & get price", url: waLink(summary) },
        state: state
      };
    }

    if (has(t, ["call now", "call karo", "phone", "number", "contact", "sampark"])) {
      return { text: "Aap humein kabhi bhi call kar sakte hain — enquiry 24/7 open hai.\n" +
        PHONE + "\n" + PHONE2 + "\nDono number par call aur WhatsApp dono chalta hai.",
        link: { label: "Call " + PHONE, url: "tel:+919305032260" }, state: state };
    }
    if (has(t, ["whatsapp", "talk on whatsapp", "chat karo"])) {
      return { text: "WhatsApp par baat karna sabse fast hai. Button dabaiye, hum 24/7 reply karte hain.",
        link: { label: "Open WhatsApp", url: waLink("Hello Vashu Car Carrier, I want a price quote.") }, state: state };
    }
    if (has(t, ["pet", "kutta", "dog", "billi", "cat", "janwar", "puppy"])) {
      state.service = "Pet Transfer"; state.step = "pickup";
      return { text: "Hum har type ke pet ka transfer karte hain, aapki requirement ke hisaab se plan karke. " +
        "Pehle pickup city bata dijiye — pet kahan se bhejna hai?", state: state };
    }
    if (has(t, ["ghar", "house", "shifting", "saman", "household", "packers", "furniture"])) {
      state.service = "Household Shifting"; state.step = "pickup";
      return { text: "Household shifting me packing, loading, transport aur unloading sab arrange hota hai. " +
        "Pickup city bata dijiye — ghar kahan se shift karna hai?", state: state };
    }
    if (has(t, ["bike", "motorcycle", "scooter", "two wheeler", "two-wheeler"])) {
      state.service = "Bike Transport"; state.step = "pickup";
      return { text: "Bike transport poore India me hota hai. Pickup city bata dijiye — bike kahan se bhejni hai?", state: state };
    }
    if (has(t, ["car", "gaadi", "gadi", "vehicle", "car bhejni", "car transport"])) {
      state.service = "Car Transport"; state.step = "pickup";
      return { text: "Car transport humari khaasiyat hai — Kanpur/Lucknow se kahin bhi, aur India me kisi bhi city se kisi bhi city tak. " +
        "Pickup city bata dijiye — car kahan se bhejni hai?", state: state };
    }
    if (has(t, ["advance", "booking", "book karna"])) {
      return { text: "Booking 50% advance se confirm hoti hai, payment kisi bhi mode se kar sakte hain. Baaki amount humse agreed hisaab se. Booking ke liye pickup aur delivery city bata dijiye, ya seedha WhatsApp kar dijiye.",
        link: { label: "Book on WhatsApp", url: waLink("Hello Vashu Car Carrier, I want to book transport.") }, state: state };
    }
    if (has(t, ["price", "kitna", "rate", "charge", "cost", "paisa", "quote", "get price", "daam", "bhaada", "bhada"])) {
      state.step = "service-pick";
      return { text: "Price distance aur service par depend karta hai, isliye exact price hum call/WhatsApp par confirm karte hain — koi hidden charge nahi. " +
        "Aapko kya bhejna hai: car, bike, pet ya household? Bas naam likh dijiye.", state: state };
    }
    if (state.step === "service-pick") { /* handled by service keywords above; fallthrough */ }
    if (has(t, ["book", "booking", "advance", "payment", "confirm"])) {
      return { text: "Booking 50% advance se confirm hoti hai, payment kisi bhi mode se kar sakte hain. " +
        "Baaki amount humse agreed hisaab se. Booking ke liye pickup aur delivery city bata dijiye, ya seedha WhatsApp kar dijiye.",
        link: { label: "Book on WhatsApp", url: waLink("Hello Vashu Car Carrier, I want to book transport.") }, state: state };
    }
    if (has(t, ["document", "papers", "rc", "kagaz", "kagaj"])) {
      return { text: "Car/bike ke liye aam taur par RC copy, valid insurance, PUC aur owner ID proof ready rakha jata hai. " +
        "Exact documents hum call par confirm kar denge — " + PHONE + ".", state: state };
    }
    if (has(t, ["insurance", "bima", "damage", "suraksha"])) {
      return { text: "Insurance ki details aapke move par depend karti hain. Call ya WhatsApp par poochhiye, " +
        "hum booking se pehle saaf bata denge — " + PHONE + ".",
        link: { label: "Ask on WhatsApp", url: waLink("Hello, please share insurance details for my move.") }, state: state };
    }
    if (has(t, ["time", "kitne din", "delivery", "kab pahunchega", "days"])) {
      return { text: "Delivery time distance par depend karta hai. Booking confirm karte time hum expected time bata dete hain " +
        "aur raaste me call/WhatsApp par updates dete rehte hain.", state: state };
    }
    if (has(t, ["kanpur", "lucknow", "office", "address", "kahan hai", "location"])) {
      return { text: "Humare do office hain — Kanpur (1423, Hanumant Vihar, Naubasta, Kanpur 208021) aur Lucknow. " +
        "Lucknow office ke address ke liye call kar dijiye: " + PHONE + ". Service poore India me hai.", state: state };
    }
    if (has(t, ["review", "rating", "feedback"])) {
      return { text: "Aap website ke Reviews page par apna review de sakte hain. Review approval ke baad site par dikhta hai, taaki spam na aaye.",
        link: { label: "Open Reviews page", url: "/reviews" }, state: state };
    }
    if (has(t, ["hello", "hi", "namaste", "hey", "hii"])) {
      return { text: "Namaste! Main Vashu Car Carrier ka chat assistant hoon. Car, bike, pet ya household — " +
        "kya bhejna hai aur kahan se kahan? Main aapko price ke liye WhatsApp tak le chalunga.", state: state };
    }
    if (has(t, ["thank", "dhanyavaad", "shukriya", "ok", "theek"])) {
      return { text: "Dhanyavaad! Kuch aur chahiye ho to yahin likh dijiye, ya call kar dijiye: " + PHONE + " (24/7).", state: state };
    }
    return { text: "Samajh gaya. Main price, booking, car/bike/pet/household shifting me madad kar sakta hoon. " +
      "Aap bas ye bata dijiye: kya bhejna hai, pickup city aur delivery city. " +
      "Ya seedha baat kijiye — call/WhatsApp " + PHONE + " (24/7).", state: state };
  }

  var api = { replyFor: replyFor, QUICK: QUICK, waLink: waLink };
  root.VCCChat = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
