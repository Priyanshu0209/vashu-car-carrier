// Rule-based chat assistant logic for Vashu Car Carrier.
// Answers only with real business facts. No invented prices or claims.
// Language: starts in English, then follows the user's language —
// English, Hinglish (Roman Hindi) or Hindi (Devanagari).
(function (root) {
  "use strict";
  var WA_NUMBER = "919305032260";
  var PHONE = "+91 93050 32260";
  var PHONE2 = "+91 88999 96680";
  var PHONE3 = "+91 70684 32513";
  var EMAIL = "vashucarcarrier@gmail.com";

  var QUICK = ["Get price", "Book transport", "Pet transfer", "House shifting", "Talk on WhatsApp", "Call now"];

  var GREETING = "Hello! I am the Vashu Car Carrier chat assistant (automatic replies). " +
    "Car, bike, pet or household shifting — I can help with price and booking. " +
    "To talk to a person, call/WhatsApp is open 24/7: +91 93050 32260.";

  var ID_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  function makeId(prefix) {
    var d = new Date();
    var ymd = String(d.getFullYear()).slice(2) +
      ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
    var rand = "", bytes = new Uint8Array(6);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (var i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < 6; j++) rand += ID_CHARS[bytes[j] % ID_CHARS.length];
    return prefix + "-" + ymd + "-" + rand;
  }

  function waLink(text) {
    return "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(text);
  }

  function has(t, words) {
    return words.some(function (w) { return t.indexOf(w) !== -1; });
  }
  function hasWord(t, words) {
    return words.some(function (w) {
      return new RegExp("(^|[^a-z])" + w + "([^a-z]|$)").test(t);
    });
  }

  var HINGLISH_WORDS = ["kitna", "kitne", "kitni", "bhejna", "bhejni", "bhej", "hai", "hain",
    "kya", "kahan", "kaise", "karni", "karna", "karo", "mera", "meri", "mujhe", "ghar",
    "kutta", "billi", "gaadi", "gadi", "kagaz", "kagaj", "bima", "sampark", "dhanyavaad",
    "shukriya", "theek", "chahiye", "lagega", "lagenge", "lagta", "pahunchega", "bata",
    "dijiye", "namaste", "janwar", "saman", "daam", "bhaada", "bhada", "paisa", "hogi",
    "hoga", "aap", "aapki", "hum", "humari", "mein", "se", "tak", "aur", "bhi", "nahi"];
  var ENGLISH_WORDS = ["please", "want", "need", "how", "what", "where", "when", "price",
    "booking", "book", "hello", "thank", "thanks", "transport", "shift", "shifting",
    "delivery", "office", "call", "pet", "house", "car", "bike", "insurance", "documents"];

  // Returns 'en', 'hinglish' or 'hi', or null to keep the current language.
  function detectLang(rawText) {
    var t = String(rawText || "").toLowerCase().trim();
    // Explicit requests first — they contain words of the other language.
    if (has(t, ["speak english", "speak in english", "talk in english", "english me baat",
      "english mein baat", "english me bolo", "in english please", "अंग्रेज़ी", "अंग्रेजी"])) return "en";
    if (has(t, ["हिंदी में बात", "हिन्दी में बात", "हिंदी में बोल", "हिन्दी में बोल"])) return "hi";
    if (has(t, ["speak hindi", "speak in hindi", "talk in hindi", "hindi me baat",
      "hindi mein baat", "hindi me bolo", "hindi mein bolo"])) return "hinglish";
    if (/[ऀ-ॿ]/.test(rawText || "")) return "hi";
    if (hasWord(t, HINGLISH_WORDS)) return "hinglish";
    if (hasWord(t, ENGLISH_WORDS)) return "en";
    return null; // e.g. just a city name — keep current language
  }

  function isOnlyLangRequest(t) {
    var rest = t.replace(/speak|talk|in|english|hindi|mein|me|baat|karo|bolo|please|हिंदी|हिन्दी|में|बात|करो|बोलो/g, "")
      .replace(/[^a-zऀ-ॿ]/g, "");
    return rest.length === 0;
  }

  var T = {
    en: {
      askDelivery: function (p) { return "Pickup city: " + p + ". Now please tell me the delivery city — where should it go?"; },
      handoff: function (s, p, d) {
        return "Perfect. " + s + ": " + p + " → " + d + ".\n" +
          "The price depends on the distance, so we confirm the exact price on WhatsApp/call. " +
          "Tap the button below — your details will be ready in WhatsApp.";
      },
      handoffBtn: "Send on WhatsApp & get price",
      call: "You can call us any time — enquiries are open 24/7.\n" + PHONE + "\n" + PHONE2 + "\n" + PHONE3 + "\nEmail: " + EMAIL +
        "\nAll three numbers work for calls and WhatsApp.",
      callBtn: "Call " + PHONE,
      callPrefix: "Call ",
      emailBtn: "Email us",
      whatsapp: "WhatsApp is the fastest way to talk. Tap the button — we reply 24/7.",
      whatsappBtn: "Open WhatsApp",
      pet: "We transfer all types of pets, planned as per your requirement. First, please tell me the pickup city — from where should the pet be sent?",
      move: "Sure — please tell me the pickup city, and we will confirm the details and price on call/WhatsApp before booking.",
      house: "Household shifting includes packing, loading, transport and unloading, all arranged by us. Please tell me the pickup city — from where is the house shifting?",
      bike: "Bike transport is available any city to any city across India. Please tell me the pickup city — from where should the bike be sent?",
      car: "Car transport is our speciality — any city in India to any city in India, pickup from your doorstep in every state. Please tell me the pickup city — from where should the car be sent?",
      booking: "Booking is confirmed with 50% advance, and you can pay by any mode. The balance is as agreed with us. To book, tell me the pickup and delivery cities, or simply WhatsApp us.",
      bookingBtn: "Book on WhatsApp",
      price: "The price depends on the distance and service, so we confirm the exact price on call/WhatsApp — no hidden charges. What do you want to send: car, bike, pet or household? Just type the name.",
      documents: "For a car/bike, generally keep the RC copy, valid insurance, PUC and owner ID proof ready. We will confirm the exact documents on call — " + PHONE + ".",
      insurance: "Insurance details depend on your move. Please ask on call or WhatsApp and we will explain clearly before booking — " + PHONE + ".",
      insuranceBtn: "Ask on WhatsApp",
      time: "Delivery time depends on the distance. When your booking is confirmed we tell you the expected time, and we keep giving updates on call/WhatsApp on the way.",
      office: "We have two offices — Kanpur (1423, Hanumant Vihar, Naubasta, Kanpur 208021) and Lucknow (E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012). Our service covers all of India.",
      review: "You can add your review on the Reviews page of this website. Reviews appear on the site after approval, so spam does not come in.",
      reviewBtn: "Open Reviews page",
      complaint: "Sorry to hear that. You can register a complaint on our Complaint / Support page, or send it directly on WhatsApp/email — our team will contact you on your mobile number.",
      complaintBtn: "Open Complaint / Support page",
      callback: "Sure — tap WhatsApp below and send your name, mobile number and service, and our team will call you back. Or request a callback on the Support page.",
      callbackBtn: "Request callback on WhatsApp",
      track: "Move updates are given on call and WhatsApp by our team. Tap below and share your name, route and Booking ID if you have one — we will tell you the latest update.",
      trackBtn: "Ask for update on WhatsApp",
      bookingIdLine: function (id) { return "\nYour Booking ID: " + id + " — save it and quote it on call/WhatsApp for updates."; },
      greeting: "Hello! I am the Vashu Car Carrier chat assistant. Car, bike, pet or household — what do you want to send, and from where to where? I will take you to WhatsApp for the price.",
      thanks: "Thank you! If you need anything else, type here or call us: " + PHONE + " (24/7).",
      fallback: "Understood. I can help with price, booking, and car/bike/pet/household shifting. Just tell me: what you want to send, the pickup city and the delivery city. Or talk to us directly — call/WhatsApp " + PHONE + " (24/7).",
      switched: "Sure, I will continue in English. How can I help you — car, bike, pet or household shifting?"
    },
    hinglish: {
      askDelivery: function (p) { return "Pickup city: " + p + ". Ab delivery city bata dijiye — kahan bhejna hai?"; },
      handoff: function (s, p, d) {
        return "Perfect. " + s + ": " + p + " → " + d + ".\n" +
          "Price distance ke hisaab se hota hai, isliye exact price hum WhatsApp/call par confirm karte hain. " +
          "Neeche button dabaiye, aapki details WhatsApp me ready milengi.";
      },
      handoffBtn: "WhatsApp par bhejo aur price pao",
      call: "Aap humein kabhi bhi call kar sakte hain — enquiry 24/7 open hai.\n" + PHONE + "\n" + PHONE2 + "\n" + PHONE3 + "\nEmail: " + EMAIL +
        "\nTeeno number par call aur WhatsApp dono chalta hai.",
      callBtn: "Call karo " + PHONE,
      callPrefix: "Call karo ",
      emailBtn: "Email karo",
      whatsapp: "WhatsApp par baat karna sabse fast hai. Button dabaiye, hum 24/7 reply karte hain.",
      whatsappBtn: "WhatsApp kholo",
      pet: "Hum har type ke pet ka transfer karte hain, aapki requirement ke hisaab se plan karke. Pehle pickup city bata dijiye — pet kahan se bhejna hai?",
      move: "Theek hai — pickup city bata dijiye, details aur price booking se pehle call/WhatsApp par confirm kar denge.",
      house: "Household shifting me packing, loading, transport aur unloading sab arrange hota hai. Pickup city bata dijiye — ghar kahan se shift karna hai?",
      bike: "Bike transport India me kisi bhi city se kisi bhi city tak hota hai. Pickup city bata dijiye — bike kahan se bhejni hai?",
      car: "Car transport humari khaasiyat hai — India me kisi bhi city se kisi bhi city tak, har state me aapke ghar se pickup. Pickup city bata dijiye — car kahan se bhejni hai?",
      booking: "Booking 50% advance se confirm hoti hai, payment kisi bhi mode se kar sakte hain. Baaki amount humse agreed hisaab se. Booking ke liye pickup aur delivery city bata dijiye, ya seedha WhatsApp kar dijiye.",
      bookingBtn: "WhatsApp par book karo",
      price: "Price distance aur service par depend karta hai, isliye exact price hum call/WhatsApp par confirm karte hain — koi hidden charge nahi. Aapko kya bhejna hai: car, bike, pet ya household? Bas naam likh dijiye.",
      documents: "Car/bike ke liye aam taur par RC copy, valid insurance, PUC aur owner ID proof ready rakha jata hai. Exact documents hum call par confirm kar denge — " + PHONE + ".",
      insurance: "Insurance ki details aapke move par depend karti hain. Call ya WhatsApp par poochhiye, hum booking se pehle saaf bata denge — " + PHONE + ".",
      insuranceBtn: "WhatsApp par poochho",
      time: "Delivery time distance par depend karta hai. Booking confirm karte time hum expected time bata dete hain aur raaste me call/WhatsApp par updates dete rehte hain.",
      office: "Humare do office hain — Kanpur (1423, Hanumant Vihar, Naubasta, Kanpur 208021) aur Lucknow (E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012). Service poore India me hai.",
      review: "Aap website ke Reviews page par apna review de sakte hain. Review approval ke baad site par dikhta hai, taaki spam na aaye.",
      reviewBtn: "Reviews page kholo",
      complaint: "Sun kar afsos hua. Aap Complaint / Support page par complaint darj kar sakte hain, ya seedha WhatsApp/email par bhej dijiye — humari team aapke mobile number par contact karegi.",
      complaintBtn: "Complaint / Support page kholo",
      callback: "Bilkul — neeche WhatsApp button dabakar apna naam, mobile number aur service bhej dijiye, humari team aapko call back karegi. Support page par bhi callback request kar sakte hain.",
      callbackBtn: "WhatsApp par callback mango",
      track: "Move ke updates humari team call aur WhatsApp par deti hai. Neeche button dabakar apna naam, route aur Booking ID (agar hai) bhej dijiye — hum latest update bata denge.",
      trackBtn: "WhatsApp par update poochho",
      bookingIdLine: function (id) { return "\nAapki Booking ID: " + id + " — ise save kar lijiye, updates ke liye call/WhatsApp par ye ID batani hogi."; },
      greeting: "Namaste! Main Vashu Car Carrier ka chat assistant hoon. Car, bike, pet ya household — kya bhejna hai aur kahan se kahan? Main aapko price ke liye WhatsApp tak le chalunga.",
      thanks: "Dhanyavaad! Kuch aur chahiye ho to yahin likh dijiye, ya call kar dijiye: " + PHONE + " (24/7).",
      fallback: "Samajh gaya. Main price, booking, car/bike/pet/household shifting me madad kar sakta hoon. Aap bas ye bata dijiye: kya bhejna hai, pickup city aur delivery city. Ya seedha baat kijiye — call/WhatsApp " + PHONE + " (24/7).",
      switched: "Theek hai, ab main aapse isi language me baat karunga. Bataiye, kya madad karun — car, bike, pet ya household shifting?"
    },
    hi: {
      askDelivery: function (p) { return "पिकअप शहर: " + p + "। अब डिलीवरी शहर बताइए — कहाँ भेजना है?"; },
      handoff: function (s, p, d) {
        return "बहुत बढ़िया। " + s + ": " + p + " → " + d + "।\n" +
          "कीमत दूरी के हिसाब से होती है, इसलिए सही कीमत हम WhatsApp/call पर बताते हैं। " +
          "नीचे बटन दबाइए, आपकी जानकारी WhatsApp में तैयार मिलेगी।";
      },
      handoffBtn: "WhatsApp पर भेजें और कीमत जानें",
      call: "आप हमें कभी भी call कर सकते हैं — पूछताछ 24/7 खुली है।\n" + PHONE + "\n" + PHONE2 + "\n" + PHONE3 + "\nEmail: " + EMAIL +
        "\nतीनों नंबर पर call और WhatsApp दोनों चलता है।",
      callBtn: "Call करें " + PHONE,
      callPrefix: "Call करें ",
      emailBtn: "Email करें",
      whatsapp: "WhatsApp पर बात करना सबसे तेज़ है। बटन दबाइए, हम 24/7 जवाब देते हैं।",
      whatsappBtn: "WhatsApp खोलें",
      pet: "हम हर तरह के pet का transfer करते हैं, आपकी ज़रूरत के हिसाब से योजना बनाकर। पहले पिकअप शहर बताइए — pet कहाँ से भेजना है?",
      move: "ठीक है — पिकअप शहर बताइए, details और price booking से पहले call/WhatsApp पर confirm कर देंगे।",
      house: "घर की shifting में packing, loading, transport और unloading सब हम arrange करते हैं। पिकअप शहर बताइए — घर कहाँ से shift करना है?",
      bike: "Bike transport भारत में किसी भी शहर से किसी भी शहर तक होता है। पिकअप शहर बताइए — bike कहाँ से भेजनी है?",
      car: "Car transport हमारी ख़ासियत है — भारत में किसी भी शहर से किसी भी शहर तक, हर राज्य में आपके घर से pickup। पिकअप शहर बताइए — car कहाँ से भेजनी है?",
      booking: "Booking 50% advance से confirm होती है, payment किसी भी mode से कर सकते हैं। बाकी रकम हमारे तय हिसाब से। Booking के लिए पिकअप और डिलीवरी शहर बताइए, या सीधे WhatsApp कर दीजिए।",
      bookingBtn: "WhatsApp पर book करें",
      price: "कीमत दूरी और service पर निर्भर करती है, इसलिए सही कीमत हम call/WhatsApp पर बताते हैं — कोई छिपा charge नहीं। आपको क्या भेजना है: car, bike, pet या घर का सामान? बस नाम लिख दीजिए।",
      documents: "Car/bike के लिए आमतौर पर RC copy, valid insurance, PUC और owner ID proof तैयार रखा जाता है। सही documents हम call पर बता देंगे — " + PHONE + "।",
      insurance: "Insurance की जानकारी आपके move पर निर्भर करती है। Call या WhatsApp पर पूछिए, booking से पहले हम साफ़ बता देंगे — " + PHONE + "।",
      insuranceBtn: "WhatsApp पर पूछें",
      time: "Delivery का समय दूरी पर निर्भर करता है। Booking confirm करते समय हम अनुमानित समय बता देते हैं और रास्ते में call/WhatsApp पर updates देते रहते हैं।",
      office: "हमारे दो office हैं — कानपुर (1423, Hanumant Vihar, Naubasta, Kanpur 208021) और लखनऊ (E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012)। Service पूरे भारत में है।",
      review: "आप website के Reviews page पर अपना review दे सकते हैं। Review approval के बाद site पर दिखता है, ताकि spam न आए।",
      reviewBtn: "Reviews page खोलें",
      complaint: "यह सुनकर अफ़सोस हुआ। आप Complaint / Support page पर शिकायत दर्ज कर सकते हैं, या सीधे WhatsApp/email पर भेज दीजिए — हमारी team आपके mobile number पर संपर्क करेगी।",
      complaintBtn: "Complaint / Support page खोलें",
      callback: "ज़रूर — नीचे WhatsApp बटन दबाकर अपना नाम, mobile number और service भेज दीजिए, हमारी team आपको call back करेगी। Support page पर भी callback request कर सकते हैं।",
      callbackBtn: "WhatsApp पर callback माँगें",
      track: "Move के updates हमारी team call और WhatsApp पर देती है। नीचे बटन दबाकर अपना नाम, route और Booking ID (अगर है) भेज दीजिए — हम ताज़ा update बता देंगे।",
      trackBtn: "WhatsApp पर update पूछें",
      bookingIdLine: function (id) { return "\nआपकी Booking ID: " + id + " — इसे save कर लीजिए, updates के लिए call/WhatsApp पर यह ID बतानी होगी।"; },
      greeting: "नमस्ते! मैं Vashu Car Carrier का chat assistant हूँ। Car, bike, pet या घर का सामान — क्या भेजना है और कहाँ से कहाँ? मैं आपको कीमत के लिए WhatsApp तक ले चलूँगा।",
      thanks: "धन्यवाद! कुछ और चाहिए हो तो यहीं लिख दीजिए, या call कर दीजिए: " + PHONE + " (24/7)।",
      fallback: "समझ गया। मैं कीमत, booking, car/bike/pet/घर shifting में मदद कर सकता हूँ। आप बस यह बता दीजिए: क्या भेजना है, पिकअप शहर और डिलीवरी शहर। या सीधे बात कीजिए — call/WhatsApp " + PHONE + " (24/7)।",
      switched: "ठीक है, अब मैं आपसे हिंदी में बात करूँगा। बताइए, क्या मदद करूँ — car, bike, pet या घर shifting?"
    }
  };


  // Direct-contact buttons shown under bot messages that mention call/WhatsApp,
  // so the user can contact in one tap instead of copying a number.
  function waBtn(L, label, text) {
    return { label: label || L.whatsappBtn, kind: "whatsapp",
      url: waLink(text || "Hello Vashu Car Carrier, I want a price quote.") };
  }
  function callBtn(L, display, number) {
    return { label: L.callPrefix + display, kind: "call", url: "tel:+91" + number };
  }
  function primaryCall(L) { return callBtn(L, "93050 32260", "9305032260"); }
  function emailBtn(L) {
    return { label: L.emailBtn, kind: "email",
      url: "mailto:" + EMAIL + "?subject=" + encodeURIComponent("Price quote enquiry") };
  }
  function contactLinks(L, waLabel, waText) {
    return [waBtn(L, waLabel, waText), primaryCall(L), emailBtn(L)];
  }
  function allContactLinks(L) {
    return [callBtn(L, "93050 32260", "9305032260"),
      callBtn(L, "88999 96680", "8899996680"),
      callBtn(L, "70684 32513", "7068432513"),
      waBtn(L), emailBtn(L)];
  }
  function withLinks(reply, links) {
    reply.links = links;
    reply.link = links[0]; // backward compatibility
    return reply;
  }

  // state: {step, service, pickup, delivery, lang}
  function replyFor(rawText, state) {
    state = state || {};
    var t = String(rawText || "").toLowerCase().trim();

    // Language follows the user; default English.
    var detected = detectLang(rawText);
    if (detected) state.lang = detected;
    if (!state.lang) state.lang = "en";
    var L = T[state.lang];

    // Pure language-switch request: confirm in the new language.
    if (detected && isOnlyLangRequest(t) && !state.step) {
      return { text: L.switched, state: state };
    }

    if (state.step === "pickup") {
      state.pickup = rawText.trim();
      state.step = "delivery";
      return { text: L.askDelivery(state.pickup), state: state };
    }
    if (state.step === "delivery") {
      state.delivery = rawText.trim();
      state.step = null;
      var bid = makeId("VCC");
      var summary = "Hello Vashu Car Carrier, I want a price quote.\nBooking ID: " + bid + "\nService: " +
        (state.service || "Transport") + "\nPickup city: " + state.pickup +
        "\nDelivery city: " + state.delivery;
      return withLinks({
        text: L.handoff(state.service || "Transport", state.pickup, state.delivery) + L.bookingIdLine(bid),
        bookingId: bid,
        state: state
      }, [waBtn(L, L.handoffBtn, summary), primaryCall(L), emailBtn(L)]);
    }


    // Route in one message, e.g. "car Kanpur se Delhi bhejni hai" / "Delhi to Mumbai".
    if (!state.step) {
      var svc = has(t,["office shifting","office shift","office move"]) ? "Office Shifting" :
        has(t,["commercial goods","commercial","goods transport","saman bhejna"]) ? "Commercial Goods" :
        has(t,["furniture","heavy item","sofa","almirah"]) ? "Furniture / Heavy Items" :
        hasWord(t,["pet","kutta","dog","billi","cat"]) ? "Pet Transfer" :
        hasWord(t,["bike","motorcycle","scooter"]) ? "Bike Transport" :
        has(t,["ghar","house","shifting","household"]) ? "Household Shifting" :
        hasWord(t,["car","gaadi","gadi","vehicle"]) ? "Car Transport" : null;
      var words = t.replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
      var stop = {car:1,bike:1,pet:1,ghar:1,house:1,shifting:1,bhejni:1,bhejna:1,bhej:1,hai:1,hain:1,mera:1,meri:1,mujhe:1,price:1,kitna:1,kitne:1,lagega:1,transport:1,transfer:1,from:1,please:1,want:1,need:1,move:1,shift:1};
      var at = -1;
      var fromAt = words.indexOf("from");
      for (var i = 1; i < words.length - 1; i++) {
        if (words[i] === "se") { at = i; break; }
        if (words[i] === "to" && fromAt !== -1 && i > fromAt) { at = i; break; }
        if (words[i] === "to" && !stop[words[i - 1]] && !stop[words[i + 1]]) { at = i; break; }
      }
      if (svc && at > 0) {
        var before = words.slice(Math.max(0, at - 2), at).filter(function (w) { return !stop[w]; });
        var after = [];
        for (var j = at + 1; j < words.length && after.length < 2; j++) {
          if (stop[words[j]]) break;
          after.push(words[j]);
        }
        var cap = function (a) {
          return a.join(" ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        };
        var p = cap(before.slice(-2)), d = cap(after);
        if (p.length > 1 && d.length > 1 && p !== d) {
          state.service = svc; state.pickup = p; state.delivery = d; state.step = null;
          var bid2 = makeId("VCC");
          var sum = "Hello Vashu Car Carrier, I want a price quote.\nBooking ID: " + bid2 + "\nService: " + svc +
            "\nPickup city: " + p + "\nDelivery city: " + d;
          return withLinks({ text: L.handoff(svc, p, d) + L.bookingIdLine(bid2), bookingId: bid2, state: state },
            [waBtn(L, L.handoffBtn, sum), primaryCall(L), emailBtn(L)]);
        }
      }
    }

    if (has(t, ["complaint", "shikayat", "problem", "pareshan", "refund", "cancel", "शिकायत", "परेशान", "समस्या"])) {
      return withLinks({ text: L.complaint, state: state },
        [{ label: L.complaintBtn, url: "/support", kind: "page" }].concat(
          contactLinks(L, L.whatsappBtn, "Hello Vashu Car Carrier, I have a complaint.")));
    }
    if (has(t, ["callback", "call back", "call karo mujhe", "mujhe call", "phone karo", "कॉल बैक", "मुझे कॉल"])) {
      return withLinks({ text: L.callback, state: state },
        contactLinks(L, L.callbackBtn, "Hello Vashu Car Carrier, please call me back. My name and mobile: "));
    }
    if (has(t, ["track", "tracking", "update chahiye", "booking update", "kahan pahuncha", "kahan pahucha", "status", "अपडेट", "कहाँ पहुँचा"])) {
      return withLinks({ text: L.track, state: state },
        contactLinks(L, L.trackBtn, "Hello Vashu Car Carrier, meri booking ka update chahiye. Booking ID: "));
    }
    if (has(t, ["call now", "call karo", "phone", "number", "contact", "sampark", "फ़ोन", "फोन", "नंबर"])) {
      return withLinks({ text: L.call, state: state }, allContactLinks(L));
    }
    if (has(t, ["whatsapp", "talk on whatsapp", "chat karo"])) {
return withLinks({ text: L.whatsapp, state: state }, contactLinks(L));
    }
    if (hasWord(t, ["pet", "kutta", "dog", "billi", "cat", "janwar", "puppy"]) || has(t, ["कुत्ता", "बिल्ली", "जानवर"])) {
      state.service = "Pet Transfer"; state.step = "pickup";
      return { text: L.pet, state: state };
    }
    if (has(t, ["office shifting", "office shift", "office move", "commercial goods", "commercial", "furniture", "heavy item", "sofa", "almirah"])) {
      state.service = has(t, ["office shifting", "office shift", "office move"]) ? "Office Shifting" :
        has(t, ["commercial"]) ? "Commercial Goods" : "Furniture / Heavy Items";
      state.step = "pickup";
      return { text: L.move, state: state };
    }
    if (has(t, ["ghar", "house", "shifting", "saman", "household", "packers", "घर", "सामान"])) {
      state.service = "Household Shifting"; state.step = "pickup";
      return { text: L.house, state: state };
    }
    if (has(t, ["bike", "motorcycle", "scooter", "two wheeler", "two-wheeler"])) {
      state.service = "Bike Transport"; state.step = "pickup";
      return { text: L.bike, state: state };
    }
    if (hasWord(t, ["car", "gaadi", "gadi", "vehicle"]) || has(t, ["कार", "गाड़ी"])) {
      state.service = "Car Transport"; state.step = "pickup";
      return { text: L.car, state: state };
    }
    if (has(t, ["advance", "booking", "book karna", "बुकिंग"])) {
return withLinks({ text: L.booking, state: state },
        contactLinks(L, L.bookingBtn, "Hello Vashu Car Carrier, I want to book transport."));
    }
    if (has(t, ["price", "kitna", "rate", "charge", "cost", "paisa", "quote", "get price", "daam", "bhaada", "bhada", "कीमत", "कितना"])) {
      state.step = "service-pick";
      return withLinks({ text: L.price, state: state }, contactLinks(L));
    }
    if (has(t, ["book", "payment", "confirm"])) {
return withLinks({ text: L.booking, state: state },
        contactLinks(L, L.bookingBtn, "Hello Vashu Car Carrier, I want to book transport."));
    }
    if (has(t, ["document", "papers", "rc", "kagaz", "kagaj", "दस्तावेज़", "दस्तावेज", "कागज़", "कागज"])) {
      return withLinks({ text: L.documents, state: state }, contactLinks(L));
    }
    if (has(t, ["insurance", "bima", "damage", "suraksha", "बीमा"])) {
return withLinks({ text: L.insurance, state: state },
        contactLinks(L, L.insuranceBtn, "Hello, please share insurance details for my move."));
    }
    if (has(t, ["time", "kitne din", "delivery", "kab pahunchega", "days", "कितने दिन"])) {
      return withLinks({ text: L.time, state: state }, contactLinks(L));
    }
    if (has(t, ["kanpur", "lucknow", "office", "address", "kahan hai", "location", "कानपुर", "लखनऊ", "पता", "कार्यालय"])) {
      return withLinks({ text: L.office, state: state }, contactLinks(L));
    }
    if (has(t, ["review", "rating", "feedback"])) {
      return withLinks({ text: L.review, state: state },
        [{ label: L.reviewBtn, url: "/reviews", kind: "page" }].concat(contactLinks(L)));
    }
    if (hasWord(t, ["hello", "hi", "namaste", "hey", "hii"]) || has(t, ["नमस्ते"])) {
      return withLinks({ text: L.greeting, state: state }, contactLinks(L));
    }
    if (has(t, ["thank", "dhanyavaad", "shukriya", "ok", "theek", "धन्यवाद", "शुक्रिया"])) {
      return withLinks({ text: L.thanks, state: state }, contactLinks(L));
    }
    return withLinks({ text: L.fallback, state: state }, contactLinks(L));
  }

  var api = { replyFor: replyFor, QUICK: QUICK, GREETING: GREETING,
    GREETING_LINKS: contactLinks(T.en), waLink: waLink, detectLang: detectLang, makeId: makeId };
  root.VCCChat = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
