// Site + API checks. Run: npm test
import { readFileSync, existsSync } from "node:fs";
import { validateEnquiry, whatsappUrl } from "../api/enquiry.js";
import health from "../api/health.js";
import { validateReview, reviewWhatsappUrl } from "../api/review.js";
import "../assets/chat-core.js";
const chat = globalThis.VCCChat;
const chatSrc2 = readFileSync(new URL("../assets/chat-core.js", import.meta.url), "utf8");

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name); }
}

// ---- API validation ----
const good = { name: "Test User", mobile: "9876543210", service: "Car Transport",
  pickup: "Kanpur", delivery: "Delhi", date: "2026-12-25", details: "Swift car" };
let r = validateEnquiry(good);
check("valid enquiry accepted", !!r.data);
check("mobile normalised", r.data && r.data.mobile === "9876543210");
r = validateEnquiry({ ...good, mobile: "+91 98765 43210" });
check("+91 mobile accepted", !!r.data);
r = validateEnquiry({ ...good, mobile: "12345" });
check("short mobile rejected", !!r.error);
r = validateEnquiry({ ...good, mobile: "1234567890" });
check("mobile starting with 1 rejected", !!r.error);
r = validateEnquiry({ ...good, name: "" });
check("missing name rejected", !!r.error);
r = validateEnquiry({ ...good, pickup: "" });
check("missing pickup rejected", !!r.error);
r = validateEnquiry({ ...good, delivery: "" });
check("missing delivery rejected", !!r.error);
r = validateEnquiry({ ...good, service: "Helicopter" });
check("unknown service rejected", !!r.error);
r = validateEnquiry({ ...good, date: "25-12-2026" });
check("bad date format rejected", !!r.error);
r = validateEnquiry({ ...good, website: "http://spam.example" });
check("honeypot flagged as spam", r.spam === true);
r = validateEnquiry({});
check("empty enquiry rejected", !!r.error);

const url = whatsappUrl(validateEnquiry(good).data);
check("whatsapp url targets business number", url.startsWith("https://wa.me/919305032260?text="));
const decoded = decodeURIComponent(url.split("text=")[1]);
check("whatsapp text has name", decoded.includes("Name: Test User"));
check("whatsapp text has route", decoded.includes("Pickup location: Kanpur") && decoded.includes("Delivery location: Delhi"));
check("whatsapp text has service+date", decoded.includes("Service: Car Transport") && decoded.includes("2026-12-25"));

// health handler
let status = 0, body = null;
health({}, { status(c) { status = c; return { json(b) { body = b; } }; } });
check("health endpoint ok", status === 200 && body.ok === true);

// ---- Pages ----
const pages = ["index","car-transport","bike-transport","pet-transfer","household-shifting",
  "routes","reviews","about","faq","contact","privacy-policy","terms","404"];
const html = {};
for (const p of pages) {
  const f = new URL(`../${p}.html`, import.meta.url);
  check(`page exists: ${p}.html`, existsSync(f));
  html[p] = readFileSync(f, "utf8");
  check(`${p}: has title`, /<title>[^<]{10,}<\/title>/.test(html[p]));
  check(`${p}: has meta description`, /name="description"/.test(html[p]));
  check(`${p}: canonical on vashucarcarrier.in`, html[p].includes('rel="canonical" href="https://vashucarcarrier.in'));
  check(`${p}: call link present`, html[p].includes("tel:+919305032260"));
  check(`${p}: whatsapp link present`, html[p].includes("wa.me/919305032260"));
  check(`${p}: sticky actions present`, html[p].includes("sticky-actions"));
  check(`${p}: brand name correct`, html[p].includes("Vashu Car Carrier"));
  check(`${p}: real email only`, html[p].includes("vashucarcarrier@gmail.com") && !/info@vashu|support@vashu/.test(html[p]));
  check(`${p}: no GPS/ISO/IBA claims`, !/GPS|ISO 9001|IBA approved|live tracking/i.test(html[p]));
  check(`${p}: no invented price`, !/₹\s?\d/.test(html[p]));
}
check("home has enquiry form", html.index.includes('form class="enquiry"'));
check("home form above fold (in hero)", html.index.indexOf('form class="enquiry"') < html.index.indexOf("What we move"));
for (const p of ["car-transport","bike-transport","pet-transfer","household-shifting","routes","contact"]) {
  check(`${p} has enquiry form`, html[p].includes('form class="enquiry"'));
}
check("home mentions both owners", html.index.includes("Harsh Dixit") && html.index.includes("Shiva Dixit"));
check("home mentions 50% advance", html.index.includes("50% advance"));
check("home mentions 20+ years", html.index.includes("20+"));
check("kanpur address present", html.contact.includes("Hanumant Vihar") && html.contact.includes("208021"));
check("lucknow address present, no invented PIN", html.contact.includes("E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow") && !/Lucknow[^<]{0,40}226\d{3}/.test(html.contact));
check("ad slots present but empty of fake ads", html.index.includes("ad-slot") && !html.index.includes("ca-pub-"));

// internal links resolve to pages
const known = new Set(["/", ...pages.map(p => "/" + p)]);
let broken = [];
for (const p of pages) {
  for (const m of html[p].matchAll(/href="(\/[^"#]*)"/g)) {
    const href = m[1];
    if (href.startsWith("/assets/")) {
      if (!existsSync(new URL(".." + href, import.meta.url))) broken.push(p + " -> " + href);
    } else if (!known.has(href)) broken.push(p + " -> " + href);
  }
}
check("no broken internal links" + (broken.length ? " (" + broken.join(", ") + ")" : ""), broken.length === 0);

// seo files
const sitemap = readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8");
check("sitemap lists all main pages", ["/car-transport","/pet-transfer","/routes","/contact"].every(u => sitemap.includes("https://vashucarcarrier.in" + u)));
const robots = readFileSync(new URL("../robots.txt", import.meta.url), "utf8");
check("robots points to sitemap", robots.includes("Sitemap: https://vashucarcarrier.in/sitemap.xml"));
const cfg = readFileSync(new URL("../assets/config.js", import.meta.url), "utf8");
check("adsense id empty by default", cfg.includes('adsensePublisherId: ""'));
const schemaOk = (() => { try {
  const m = html.index.match(/application\/ld\+json">([^<]+)</);
  const j = JSON.parse(m[1]);
  return j["@type"] === "MovingCompany" && JSON.stringify(j.telephone).includes("9305032260");
} catch { return false; } })();
check("JSON-LD schema valid with real phone", schemaOk);



// ---- Reviews API ----
const goodReview = { rating: 5, name: "Test Customer", city: "Kanpur", service: "Car Transport",
  route: "Kanpur to Delhi", text: "Car reached safely and updates were regular.", mobile: "9876543210" };
let rv = validateReview(goodReview);
check("valid review accepted", !!rv.data);
check("review rating kept", rv.data && rv.data.rating === 5);
rv = validateReview({ ...goodReview, rating: 0 });
check("rating 0 rejected", !!rv.error);
rv = validateReview({ ...goodReview, rating: 6 });
check("rating 6 rejected", !!rv.error);
rv = validateReview({ ...goodReview, text: "good" });
check("too-short review rejected", !!rv.error);
rv = validateReview({ ...goodReview, text: "Visit http://spam.example for offers now please" });
check("review with link rejected", !!rv.error);
rv = validateReview({ ...goodReview, mobile: "123" });
check("bad optional mobile rejected", !!rv.error);
rv = validateReview({ ...goodReview, mobile: "" });
check("empty optional mobile accepted", !!rv.data);
rv = validateReview({ ...goodReview, website: "spam" });
check("review honeypot flagged", rv.spam === true);
const rurl = reviewWhatsappUrl(validateReview(goodReview).data);
check("review whatsapp goes to owner", rurl.startsWith("https://wa.me/919305032260?text="));
check("review whatsapp asks approval", decodeURIComponent(rurl).includes("APPROVE"));
check("reviews page has form + star picker", html.reviews.includes("review-form") && html.reviews.includes("star-picker"));
check("reviews page states approval flow", html.reviews.includes("approval"));
check("home has reviews section", html.index.includes("approved-reviews"));
const approved = JSON.parse(readFileSync(new URL("../assets/reviews.json", import.meta.url), "utf8"));
check("no fake seeded reviews", Array.isArray(approved) && approved.length === 0);

// ---- Chatbot ----
let st = {};
let cr = chat.replyFor("car bhejni hai", st); st = cr.state;
check("chat: car keyword asks pickup", cr.text.includes("Pickup city") && st.service === "Car Transport");
cr = chat.replyFor("Kanpur", st); st = cr.state;
check("chat: pickup stored, asks delivery", st.pickup === "Kanpur" && cr.text.includes("delivery city"));
cr = chat.replyFor("Delhi", st); st = cr.state;
check("chat: handoff whatsapp link with summary", !!cr.link && cr.link.url.startsWith("https://wa.me/919305032260") && decodeURIComponent(cr.link.url).includes("Kanpur") && decodeURIComponent(cr.link.url).includes("Delhi"));
cr = chat.replyFor("price kitna lagega", {});
check("chat: hinglish price answer, no invented rate", cr.text.includes("distance") && !/₹\s?\d/.test(cr.text));
cr = chat.replyFor("mera kutta bhejna hai", {});
check("chat: pet hinglish keyword", cr.state.service === "Pet Transfer");
cr = chat.replyFor("ghar shifting karni hai", {});
check("chat: household hinglish keyword", cr.state.service === "Household Shifting");
cr = chat.replyFor("booking kaise hogi advance kitna", {});
check("chat: booking 50% advance", cr.text.includes("50%"));
cr = chat.replyFor("insurance hai kya", {});
check("chat: insurance honest answer", cr.text.includes("WhatsApp") && !cr.text.includes("included"));
cr = chat.replyFor("office kahan hai", {});
check("chat: offices answer with lucknow address", cr.text.includes("Kanpur") && cr.text.includes("E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow"));
check("chat: lucknow address all languages", chatSrc2.includes("Lucknow (E-4/447") && (chatSrc2.match(/E-4\/447/g) || []).length >= 3);
cr = chat.replyFor("call now", {});
check("chat: call now gives numbers", cr.text.includes("93050 32260") && cr.link.url.startsWith("tel:"));
cr = chat.replyFor("documents kya lagenge", {});
check("chat: documents RC answer", cr.text.includes("RC"));
cr = chat.replyFor("hello", {});
check("chat: greeting labels assistant", cr.text.includes("chat assistant"));
// ---- Chatbot language: English first, then user's language ----
check("chat lang: greeting starts in English", chat.GREETING.startsWith("Hello!") && chat.GREETING.includes("chat assistant"));
let ls = {};
let lr = chat.replyFor("What is the price for car transport?", ls); ls = lr.state;
check("chat lang: English question, English reply", ls.lang === "en" && lr.text.includes("our speciality"));
lr = chat.replyFor("car bhejni hai", {}); ls = lr.state;
check("chat lang: Hinglish switches reply language", ls.lang === "hinglish" && lr.text.includes("bata dijiye"));
lr = chat.replyFor("Kanpur", ls); ls = lr.state;
check("chat lang: Hinglish persists at pickup step", ls.lang === "hinglish" && lr.text.includes("Ab delivery city"));
lr = chat.replyFor("Delhi", ls); ls = lr.state;
check("chat lang: Hinglish persists at handoff", ls.lang === "hinglish" && lr.text.includes("distance ke hisaab se"));
lr = chat.replyFor("मुझे कार भेजनी है", {}); ls = lr.state;
check("chat lang: Devanagari switches to Hindi", ls.lang === "hi" && /[ऀ-ॿ]/.test(lr.text) && lr.state.service === "Car Transport");
lr = chat.replyFor("कानपुर", ls); ls = lr.state;
check("chat lang: Hindi persists at pickup step", ls.lang === "hi" && lr.text.includes("डिलीवरी शहर"));
lr = chat.replyFor("Hindi me baat karo", {}); ls = lr.state;
check("chat lang: explicit Hindi request switches", ls.lang === "hinglish" && lr.text.includes("Theek hai"));
lr = chat.replyFor("English me baat karo", ls); ls = lr.state;
check("chat lang: explicit English request switches back", ls.lang === "en" && lr.text.includes("continue in English"));
lr = chat.replyFor("speak in Hindi", {}); ls = lr.state;
check("chat lang: 'speak in Hindi' switches", ls.lang === "hinglish");
lr = chat.replyFor("हिंदी में बात करो", {}); ls = lr.state;
check("chat lang: Devanagari Hindi request switches to Hindi", ls.lang === "hi" && lr.text.includes("हिंदी में बात"));
check("chat quick replies present", chat.QUICK.includes("Get price") && chat.QUICK.includes("Talk on WhatsApp"));
check("chat widget on home", html.index.includes("chat-launch") && html.index.includes("chat-panel"));
check("chat widget on service page", html["car-transport"].includes("chat-panel"));


// ---- Location selection / map picker ----
const locJs = readFileSync(new URL("../assets/location.js", import.meta.url), "utf8");
check("location: nominatim search scoped to India", locJs.includes("countrycodes=in") && locJs.includes("addressdetails=1") && locJs.includes("limit=6"));
check("location: debounce + min chars + abort stale", locJs.includes("350") && locJs.includes("length < 3") && locJs.includes("AbortController"));
check("location: reverse geocode for map pin", locJs.includes("/reverse?") && locJs.includes("addressdetails=1"));
check("location: leaflet lazy-loaded in picker", locJs.includes("leaflet@1.9.4") && locJs.includes("tile.openstreetmap.org"));
check("location: current-location option", locJs.includes("Use my current location") && locJs.includes("geolocation"));
check("location: google maps view link", locJs.includes("google.com/maps/search/?api=1&query="));
check("location: keyboard support", locJs.includes("ArrowDown") && locJs.includes("Escape"));
for (const p of ["index","car-transport","bike-transport","pet-transfer","household-shifting","routes","contact"]) {
  check(`location: picker script on ${p}`, html[p].includes("/assets/location.js"));
  check(`location: pickup/delivery labels on ${p}`, html[p].includes("Pickup location") && html[p].includes("Delivery location"));
}
check("contact: google map embed lazy", html.contact.includes("google.com/maps?q=1423") && html.contact.includes("output=embed") && html.contact.includes('loading="lazy"'));
check("contact: google directions link", html.contact.includes("google.com/maps/dir/?api=1&destination=1423"));
check("contact: lucknow address + map + directions", html.contact.includes("E-4/447") && html.contact.includes("google.com/maps?q=E-4%2F447") && html.contact.includes("destination=E-4%2F447"));
check("lucknow: no call-for-address anywhere", !Object.values(html).join("").includes("call for the address") && !Object.values(html).join("").includes("call us for the address"));
check("lucknow: address in footer/about/faq", html.index.includes("Lucknow office: E-4/447") && html.about.includes("Lucknow office:</b> E-4/447") && html.faq.includes("Lucknow office is at E-4/447"));
check("lucknow: schema department address", html.index.includes('"department"') && html.index.includes("Maan Sarovar Yojna") && html.index.includes('"addressLocality": "Lucknow"'));

let lr2 = validateEnquiry({ ...good, pickup: "Naubasta, Kanpur, Uttar Pradesh 208021",
  pickupLat: "26.449900", pickupLng: "80.331900",
  deliveryLat: 28.6139, deliveryLng: 77.209 });
check("location: valid coords accepted", !!lr2.data && lr2.data.pickupLat === "26.449900");
const locUrl = whatsappUrl(lr2.data);
const locText = decodeURIComponent(locUrl.split("text=")[1]);
check("location: whatsapp has pickup maps link", locText.includes("Pickup on Google Maps: https://www.google.com/maps/search/?api=1&query=26.449900,80.331900"));
check("location: whatsapp has delivery maps link", locText.includes("Delivery on Google Maps: https://www.google.com/maps/search/?api=1&query=28.613900,77.209000"));
check("location: no maps links without coords", !decoded.includes("Google Maps"));
check("location: out-of-India coords rejected", !!validateEnquiry({ ...good, pickupLat: "51.5074", pickupLng: "-0.1278" }).error);
check("location: non-numeric coords rejected", !!validateEnquiry({ ...good, pickupLat: "abc", pickupLng: "80.3" }).error);
check("location: half coords rejected", !!validateEnquiry({ ...good, pickupLat: "26.44" }).error);
check("location: empty coords still fine (free-typed city)", !!validateEnquiry({ ...good, pickupLat: "", pickupLng: "" }).data);


// ---- Pan-India framing (not Kanpur/Lucknow-only) ----
check("pan-india framing: home hero any city to any city", html.index.includes("Any city to any city in India"));
check("pan-india framing: home doorstep pickup", html.index.includes("pick up from your doorstep"));
check("pan-india framing: home routes across India", html.index.includes("Popular routes across India") && html.index.includes("Delhi <b>→</b> Mumbai"));
check("pan-india framing: home pickup-from-my-city FAQ", html.index.includes("Do you pick up from my city?"));
for (const p of ["car-transport","bike-transport","pet-transfer","household-shifting"]) {
  const title = (html[p].match(/<title>(.*?)<\/title>/) || [])[1] || "";
  check(`pan-india framing: ${p} title not Kanpur/Lucknow-led`, !/Kanpur|Lucknow/.test(title));
  check(`pan-india framing: ${p} anywhere-to-anywhere copy`, /any city to any city|anywhere in India to anywhere in India/i.test(html[p]));
}
check("pan-india framing: routes varied regions", html.routes.includes("Bengaluru <b>→</b> Hyderabad") && html.routes.includes("Kolkata <b>→</b> Chennai") && html.routes.includes("Pune <b>→</b> Goa"));
check("pan-india framing: routes every-state line", html.routes.includes("Pickup and delivery available in every state") && html.routes.includes("if your city is not listed, ask us"));
check("pan-india framing: faq pickup question", html.faq.includes("Do you pick up from my city?") && html.faq.includes("anywhere in India to anywhere in India"));
const allHtml = Object.values(html).join("\n");
check("pan-india framing: no boundary phrases", !/Kanpur\/Lucknow to anywhere|From Kanpur or Lucknow to any city|home bases|Kanpur and Lucknow bases|Popular routes from Kanpur/.test(allHtml));
check("pan-india framing: topbar anywhere first", html.index.includes("Pickup &amp; delivery anywhere in India · Offices in Kanpur"));
check("pan-india framing: schema areaServed India", html.index.includes('"areaServed": {"@type": "Country", "name": "India"}'));
const chatSrc = readFileSync(new URL("../assets/chat-core.js", import.meta.url), "utf8");
check("pan-india framing: chatbot anywhere-first all languages", chatSrc.includes("any city in India to any city in India") && chatSrc.includes("kisi bhi city se kisi bhi city tak") && chatSrc.includes("किसी भी शहर से किसी भी शहर तक") && !chatSrc.includes("Kanpur/Lucknow to anywhere"));


const css = readFileSync(new URL("../assets/styles.css", import.meta.url), "utf8");
check("responsive: viewport-fit cover on all pages", Object.values(html).every(h => h.includes("viewport-fit=cover")));
check("responsive: 16px inputs (no iOS auto-zoom)", css.includes("font-size:16px;min-height:48px"));
check("responsive: safe-area insets", css.includes("env(safe-area-inset-bottom)") && css.includes("env(safe-area-inset-left)"));
check("responsive: dvh with vh fallback", css.includes("100dvh") && css.includes("100vh"));
check("responsive: 44px tap targets", css.includes(".menu-btn{min-height:44px") && css.includes(".loc-map-btn{min-height:44px"));
check("responsive: tap highlight + text-size adjust", css.includes("-webkit-tap-highlight-color") && css.includes("-webkit-text-size-adjust:100%"));
check("location: leaflet CDN fallback", locJs.includes("cdn.jsdelivr.net/npm/leaflet@1.9.4"));
check("location: search-unavailable state distinct", locJs.includes("Location search is unavailable"));

// ---- Phone fixes: third number, chat, speed, cache ----
check("third number on every page", Object.values(html).every(h => h.includes("70684 32513") && h.includes("tel:+917068432513")));
check("third number in schema array", html.index.includes('"+91-7068432513"'));
check("third number on contact card", html.contact.includes("All three numbers work"));
const chatJs = readFileSync(new URL("../assets/chat.js", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
check("chat: no keyboard pop on phones", chatJs.includes("window.innerWidth > 768"));
check("chat: typing indicator + error guard", chatJs.includes("typing") && chatJs.includes("catch (e)"));
check("chat: keyboard-aware panel", chatJs.includes("visualViewport"));
check("chat: route in one message", chat.replyFor("car Kanpur se Delhi bhejni hai", {}).text.includes("Kanpur \u2192 Delhi"));
check("chat: carrier does not trigger car", !chat.replyFor("carrier company hai kya", {}).state.step);
check("chat: call answer lists three numbers", chat.replyFor("call now", {}).text.includes("70684 32513"));
check("speed: scripts deferred + versioned", Object.values(html).every(h => !/<script src="\/assets/.test(h)) && html.index.includes("styles.css?v=") && html.index.includes("chat.js?v="));
check("speed: nav prefetch on touch", appJs.includes("prefetch") && appJs.includes("touchstart"));
check("speed: no smooth-scroll delay", css.includes("html{scroll-behavior:auto}"));
check("speed: reviews.js only where needed", !html.about.includes("reviews.js") && html.reviews.includes("reviews.js"));
check("html: no duplicate ids on home", (() => { const ids=[...html.index.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]); return new Set(ids).size===ids.length; })());


// ---- Chatbot direct-contact buttons ----
const hasBtn = (r, frag) => Array.isArray(r.links) && r.links.some(l => l.url.includes(frag));
const callReply = chat.replyFor("call now", {});
check("chat buttons: call answer has 3 call + whatsapp buttons",
  ["tel:+919305032260","tel:+918899996680","tel:+917068432513","wa.me/919305032260"].every(u => hasBtn(callReply, u)));
check("chat buttons: whatsapp answer has whatsapp + call",
  hasBtn(chat.replyFor("talk on whatsapp", {}), "wa.me/") && hasBtn(chat.replyFor("talk on whatsapp", {}), "tel:+91"));
for (const q of ["price", "booking", "insurance", "documents", "office address", "delivery time", "hello", "thank you", "something else entirely"]) {
  const r = chat.replyFor(q, {});
  check(`chat buttons: '${q}' has whatsapp + call buttons`, hasBtn(r, "wa.me/") && hasBtn(r, "tel:+91"));
}
check("chat buttons: hinglish labels", chat.replyFor("call karo", {}).links.some(l => l.label.includes("Call karo")));
check("chat buttons: hindi labels", chat.replyFor("फ़ोन नंबर", {}).links.some(l => l.label.includes("Call करें")));
check("chat buttons: hinglish price has buttons", hasBtn(chat.replyFor("kitna lagega", {}), "wa.me/"));
check("chat buttons: hindi insurance has buttons", hasBtn(chat.replyFor("बीमा", {}), "wa.me/"));
let hs = {}; let hr = chat.replyFor("car transport", hs); hs = hr.state;
check("chat buttons: no buttons on pickup question", !hr.links);
hr = chat.replyFor("Kanpur", hs); hs = hr.state;
check("chat buttons: no buttons on delivery question", !hr.links);
hr = chat.replyFor("Delhi", hs);
check("chat buttons: handoff whatsapp + call", hasBtn(hr, "wa.me/") && hasBtn(hr, "tel:+91") && hr.link.url.includes("wa.me/"));
check("chat buttons: review page + contact", hasBtn(chat.replyFor("review", {}), "/reviews") && hasBtn(chat.replyFor("review", {}), "wa.me/"));
check("chat buttons: greeting links exported", Array.isArray(chat.GREETING_LINKS) && chat.GREETING_LINKS.some(l => l.url.includes("wa.me/")));
check("chat buttons: chat.js renders links array", chatJs.includes("chat-actions") && chatJs.includes("r.links || r.link") && chatJs.includes("GREETING_LINKS"));
check("chat buttons: button CSS 44px + whatsapp/call styles",
  css.includes(".chat-action{") && css.includes("min-height:44px") && css.includes(".chat-action-whatsapp") && css.includes(".chat-action-call"));
check("chat buttons: asset version bumped", html.index.includes("chat.js?v=20261220f") && html.index.includes("styles.css?v=20261220f"));


// ---- Social links ----
const YT = "https://youtube.com/@vashucarcarrier";
const IG = "https://www.instagram.com/vashucarcarrier";
check("social: youtube+instagram in footer every page",
  Object.values(html).every(h => h.includes(`class="social-link" href="${YT}"`) && h.includes(`class="social-link" href="${IG}"`)));
check("social: labels + aria + new tab",
  html.index.includes('aria-label="Vashu Car Carrier on YouTube"') &&
  html.index.includes('aria-label="Vashu Car Carrier on Instagram"') &&
  html.index.includes(`href="${YT}" target="_blank" rel="noopener"`));
check("social: contact follow section", html.contact.includes("Follow us") && (html.contact.match(/social-link/g) || []).length >= 4);
check("social: about follow section", html.about.includes("Follow our work"));
check("social: schema sameAs keeps listings + socials",
  html.index.includes(`"sameAs": ["${YT}", "${IG}", "https://www.indiamart.com`) && html.index.includes("sulekha.com"));
check("social: no tracking params", !Object.values(html).some(h => /youtube\.com\/@vashucarcarrier\?|instagram\.com\/vashucarcarrier\?|igsh=|si=/.test(h)));
check("social: 44px tap targets css", css.includes(".social-link{") && css.includes("min-height:44px"));


// ---- Business email ----
check("email: footer mailto every page", Object.values(html).every(h => h.includes('href="mailto:vashucarcarrier@gmail.com"')));
check("email: schema email field", html.index.includes('"email": "vashucarcarrier@gmail.com"'));
check("email: contact card + button", html.contact.includes("<h3>Email</h3>") && html.contact.includes("mailto:vashucarcarrier@gmail.com?subject=Price%20quote%20enquiry"));
check("email: topbar desktop", html.index.includes('class="topbar-email"') && css.includes(".topbar-email{display:none}"));
const emailReply = chat.replyFor("call now", {});
check("email: chatbot call answer shows email + button",
  emailReply.text.includes("vashucarcarrier@gmail.com") &&
  emailReply.links.some(l => l.url.startsWith("mailto:vashucarcarrier@gmail.com?subject=Price%20quote%20enquiry")));
check("email: chatbot contact buttons include email all languages",
  hasBtn(chat.replyFor("price", {}), "mailto:") &&
  chat.replyFor("call karo", {}).links.some(l => l.label === "Email karo") &&
  chat.replyFor("फ़ोन नंबर", {}).links.some(l => l.label === "Email करें"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
