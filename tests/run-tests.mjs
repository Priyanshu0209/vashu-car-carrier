// Site + API checks. Run: npm test
import { readFileSync, existsSync } from "node:fs";
import { validateEnquiry, whatsappUrl } from "../api/enquiry.js";
import health from "../api/health.js";
import { validateReview, reviewWhatsappUrl, signToken, verifyToken, pinOk, approvalConfigured } from "../api/review.js";
import { createHash } from "node:crypto";
import { validateComplaint, complaintWhatsappUrl, complaintMailtoUrl } from "../api/complaint.js";
import { makeId } from "../api/enquiry.js";
import brandAsset from "../api/brand-asset.js";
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
const routePages = ["kanpur-to-delhi-car-transport","kanpur-to-mumbai-car-transport",
  "kanpur-to-bengaluru-car-transport","lucknow-to-delhi-car-transport",
  "lucknow-to-mumbai-car-transport","lucknow-to-hyderabad-car-transport"];
const seoPages = ["car-transport-kanpur","car-transport-lucknow","packers-and-movers-kanpur",
  "packers-and-movers-lucknow","bike-transport-kanpur","household-shifting-kanpur",
  "pet-transfer-kanpur","vehicle-transport-india","car-shifting-charges","car-transport-near-me"];
const pages = ["index","car-transport","bike-transport","pet-transfer","household-shifting",
  "routes","reviews","about","faq","contact","support","privacy-policy","terms","404", ...routePages, ...seoPages];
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
check("lucknow address with PIN 226012", html.contact.includes("E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012"));
check("no advertisement sections on any page", Object.values(html).every(h => !h.includes("ad-slot") && !h.toLowerCase().includes("adsense")));

// internal links resolve to pages
const known = new Set(["/", ...pages.map(p => "/" + p)]);
let broken = [];
for (const p of pages) {
  for (const m of html[p].matchAll(/href="(\/[^"#]*)"/g)) {
    const href = m[1];
    if (href.startsWith("/assets/") || /\.(ico|png|svg)$/.test(href)) {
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
check("no adsense config or ads.txt", !cfg.toLowerCase().includes("adsense") && !existsSync(new URL("../ads.txt", import.meta.url)));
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
check("approved seed review present, no mobile", approved.length === 1 && approved[0].reviewId === "VCC-REV-261220-9N36KC" && !("mobile" in approved[0]));
const testEnv = { BLOB_READ_WRITE_TOKEN: "x", REVIEW_SECRET: "test-secret",
  REVIEW_ADMIN_PIN_HASH: createHash("sha256").update("1234").digest("hex") };
check("approval configured with env", approvalConfigured(testEnv));
check("approval not configured without env", !approvalConfigured({}));
const exp = Date.now() + 60000, tok = signToken("VCC-REV-1", "approve", exp, testEnv);
check("signed token verifies", verifyToken("VCC-REV-1", "approve", exp, tok, testEnv));
check("tampered token rejected", !verifyToken("VCC-REV-1", "reject", exp, tok, testEnv));
check("expired token rejected", !verifyToken("VCC-REV-1", "approve", Date.now() - 1, signToken("VCC-REV-1", "approve", Date.now() - 1, testEnv), testEnv));
check("owner PIN ok / wrong PIN rejected", pinOk("1234", testEnv) && !pinOk("9999", testEnv));
const waLinks = decodeURIComponent(reviewWhatsappUrl({ ...validateReview(goodReview).data, reviewId: "VCC-REV-1" }, testEnv));
check("owner whatsapp has site approve link", waLinks.includes("https://vashucarcarrier.in/api/review?action=approve"));
check("owner whatsapp has site reject link", waLinks.includes("https://vashucarcarrier.in/api/review?action=reject"));

// ---- Chatbot ----
let st = {};
let cres = chat.replyFor("car bhejni hai", st); st = cres.state;
check("chat: car keyword asks pickup", cres.text.includes("Pickup city") && st.service === "Car Transport");
cres = chat.replyFor("Kanpur", st); st = cres.state;
check("chat: pickup stored, asks delivery", st.pickup === "Kanpur" && cres.text.includes("delivery city"));
cres = chat.replyFor("Delhi", st); st = cres.state;
check("chat: handoff whatsapp link with summary", !!cres.link && cres.link.url.startsWith("https://wa.me/919305032260") && decodeURIComponent(cres.link.url).includes("Kanpur") && decodeURIComponent(cres.link.url).includes("Delhi"));
cres = chat.replyFor("price kitna lagega", {});
check("chat: hinglish price answer, no invented rate", cres.text.includes("distance") && !/₹\s?\d/.test(cres.text));
cres = chat.replyFor("mera kutta bhejna hai", {});
check("chat: pet hinglish keyword", cres.state.service === "Pet Transfer");
cres = chat.replyFor("ghar shifting karni hai", {});
check("chat: household hinglish keyword", cres.state.service === "Household Shifting");
cres = chat.replyFor("booking kaise hogi advance kitna", {});
check("chat: booking 50% advance", cres.text.includes("50%"));
cres = chat.replyFor("insurance hai kya", {});
check("chat: insurance honest answer", cres.text.includes("WhatsApp") && !cres.text.includes("included"));
cres = chat.replyFor("office kahan hai", {});
check("chat: offices answer with lucknow address + PIN", cres.text.includes("Kanpur") && cres.text.includes("E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012"));
check("chat: lucknow address all languages", chatSrc2.includes("Lucknow (E-4/447") && (chatSrc2.match(/E-4\/447/g) || []).length >= 3);
cres = chat.replyFor("call now", {});
check("chat: call now gives numbers", cres.text.includes("93050 32260") && cres.link.url.startsWith("tel:"));
cres = chat.replyFor("documents kya lagenge", {});
check("chat: documents RC answer", cres.text.includes("RC"));
cres = chat.replyFor("hello", {});
check("chat: greeting labels assistant", cres.text.includes("chat assistant"));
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
check("contact: map click-to-load facade, no iframe initially", !html.contact.includes("<iframe") && html.contact.includes("data-map-src") && html.contact.includes("Tap to load Kanpur office map") && html.contact.includes("Tap to load Lucknow office map"));
check("contact: google directions link", html.contact.includes("google.com/maps/dir/?api=1&destination=1423"));
check("contact: lucknow address + map facade + directions", html.contact.includes("E-4/447") && html.contact.includes("google.com/maps?q=E-4%2F447") && html.contact.includes("226012") && html.contact.includes("destination=E-4%2F447"));
check("lucknow: no call-for-address anywhere", !Object.values(html).join("").includes("call for the address") && !Object.values(html).join("").includes("call us for the address"));
check("lucknow: address in footer/about/faq", html.index.includes("Lucknow office: E-4/447") && html.about.includes("Lucknow office:</b> E-4/447") && html.faq.includes("Lucknow office is at E-4/447"));
check("lucknow: schema department address + postalCode", html.index.includes('"department"') && html.index.includes("Maan Sarovar Yojna") && html.index.includes('"addressLocality": "Lucknow"') && html.index.includes('"postalCode": "226012"'));
check("lucknow PIN 226012 on every page", Object.values(html).every(h => h.includes("Lucknow, Uttar Pradesh 226012")));
check("lucknow PIN in chatbot all languages", (chatSrc2.match(/226012/g) || []).length >= 3);
check("all 3 numbers visible on every page", Object.values(html).every(h => ["93050 32260","88999 96680","70684 32513"].every(n => h.includes(n))));
check("all 3 numbers tel links on every page", Object.values(html).every(h => ["tel:+919305032260","tel:+918899996680","tel:+917068432513"].every(n => h.includes(n))));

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
check("speed: scripts deferred + versioned", Object.values(html).every(h => !/<script src="\/assets/.test(h)) && html.index.includes("styles.css?v=") && html.index.includes("app.js?v="));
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
check("asset version bumped", html.index.includes("app.js?v=20261222a") && html.index.includes("styles.css?v=20261221d"));
check("analytics: GA4 id in config + loader in app.js", cfg.includes("G-E7LR06XH17") && appJs.includes("googletagmanager.com/gtag/js") && appJs.includes("vashucarcarrier\\.in"));
check("email overflow: wrap anywhere in cards", css.includes('a[href^="mailto:"]{overflow-wrap:anywhere') && css.includes(".card{min-width:0"));
check("contact email one line: nowrap smaller font", css.includes('a.big-num[href^="mailto:"]{font-size:clamp(.82rem,4.2vw,.95rem)') && css.includes("white-space:nowrap;overflow-wrap:normal"));
check("desktop nav one line: nowrap + wide header", css.includes("header.site .wrap{width:min(1320px,96%)}") && css.includes("nav.main{gap:.85rem;font-size:.95rem;flex-wrap:nowrap;white-space:nowrap}"));
check("hamburger menu icon", Object.values(html).every(h => h.includes('aria-label="Menu"><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span>')) && css.includes(".menu-btn.open span:nth-child(1)"));
check("menu top sheet: overlay+card links+call/wa+esc+chat hidden", appJs.includes("menu-drawer") && appJs.includes("drawer-link") && appJs.includes("--menu-top") && css.includes("translateY(-112%)") && appJs.includes("Escape") && appJs.includes("Call Now") && css.includes(".menu-overlay.open") && css.includes(".drawer-link.active") && css.includes("body.menu-open .chat-launch"));
check("speed: no chat JS on any page open", Object.values(html).every(h => !h.includes("chat-core.js?v=") && !h.includes("/assets/chat.js?v=")));
check("speed: lazy chat loader in app.js", appJs.includes("Lazy chatbot") && appJs.includes("chat-core.js?v=20261220p") && appJs.includes("Loading chat"));
check("speed: map facade handler in app.js", appJs.includes("data-map-src") && appJs.includes("createElement(\"iframe\")"));

// ---- logo ----
const asset = f => new URL("../assets/" + f, import.meta.url);
for (const f of ["logo.svg","logo-mark.svg","favicon.svg","favicon.ico","favicon-32.png","apple-touch-icon.png","logo.png","og-image.png"])
  check("logo asset exists: " + f, existsSync(asset(f)));
const markSvg = readFileSync(asset("logo-mark.svg"), "utf8");
const lockupSvg = readFileSync(asset("logo.svg"), "utf8");
check("logo mark is original V-road design", markSvg.includes("#e86a17") && markSvg.includes("stroke-dasharray"));
check("logo lockup has wordmark + tagline", lockupSvg.includes("VASHU") && lockupSvg.includes("CAR CARRIER") && lockupSvg.includes("Any city to any city in India"));
check("header logo on all pages", pages.every(p => html[p].includes('src="/assets/logo-mark.svg?v=20261220k"')));
check("footer logo on all pages", pages.every(p => html[p].includes('class="foot-logo"')));
check("favicon + apple icon on all pages", pages.every(p =>
  html[p].includes('href="/favicon.ico"') && html[p].includes('href="/icon-192.png"') &&
  html[p].includes("/assets/favicon.svg") && html[p].includes('href="/apple-touch-icon.png"')));
check("root favicon files exist (Google search logo)", ["favicon.ico","icon-192.png","apple-touch-icon.png"]
  .every(f => existsSync(new URL("../" + f, import.meta.url))));
check("favicon links have no query string", pages.every(p =>
  !/rel="(?:icon|apple-touch-icon)" href="[^"]*\?/.test(html[p])));
check("og image is new logo PNG", pages.every(p => html[p].includes("og-image.png") && !html[p].includes("og-cover")));
check("schema logo points to logo.png", html.index.includes('"logo": "https://vashucarcarrier.in/assets/logo.png"'));
check("no GST number / no Facebook on site", pages.every(p => !/GSTIN|facebook\.com/i.test(html[p])));
check("write-a-review button on home + footer link", html.index.includes('href="/reviews#write-review">Write a review') &&
  pages.every(p => html[p].includes('href="/reviews#write-review">Write a Review')));
check("review form anchor exists", html.reviews.includes('id="write-review"'));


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

// ---- sticky email + support + share/vcard/qr ----
check("sticky bar has Call WhatsApp Email on all pages", pages.every(p =>
  html[p].includes('class="btn btn-email" href="mailto:vashucarcarrier@gmail.com?subject=Price%20quote%20enquiry"')));
check("footer complaint/support link on all pages", pages.every(p => html[p].includes('href="/support">Complaint / Support')));
check("support page complaint form", html.support.includes('class="complaint-form"') &&
  html.support.includes('name="bookingId"') && html.support.includes('id="my-booking-id"') &&
  html.support.includes('class="callback-form"') && html.support.includes("Documents checklist"));
check("support page honest tracking (no GPS claim)", html.support.includes("no separate tracking login") &&
  !/live GPS|GPS tracking/i.test(html.support));
check("contact QR + vcard + share", html.contact.includes("Scan to chat on WhatsApp") &&
  html.contact.includes("/assets/vashu-car-carrier.vcf") && html.contact.includes("share-site"));
check("vcard file with 3 numbers", existsSync(asset("vashu-car-carrier.vcf")) &&
  readFileSync(asset("vashu-car-carrier.vcf"), "utf8").includes("+917068432513"));
check("whatsapp qr svg exists", existsSync(asset("whatsapp-qr.svg")));
check("sitemap includes support", readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8").includes("/support"));
check("faq complaint question", html.faq.includes("How do I register a complaint"));
check("schema contactPoint", html.index.includes('"contactPoint"'));
const appSrc = readFileSync(new URL("../assets/app.js", import.meta.url), "utf8");
check("contact share handler + back-to-top, no floating share", appSrc.includes("navigator.share") && appSrc.includes("to-top") && appSrc.includes("float-tools") && !appSrc.includes('class="share-site"'));
check("skip link + aria labels", pages.every(p => html[p].includes('class="skip"') && html[p].includes('aria-label="Main"')));

// ---- complaint API ----
const goodComplaint = { name: "Test User", mobile: "9876543210", service: "Car Transport",
  type: "Delay in pickup/delivery", route: "Kanpur to Delhi", details: "Pickup was delayed by a day.",
  bookingId: "VCC-261220-K7M4P9" };
let compres = validateComplaint(goodComplaint);
check("valid complaint accepted", !!compres.data);
check("complaint bad mobile rejected", !!validateComplaint({ ...goodComplaint, mobile: "123" }).error);
check("complaint bad type rejected", !!validateComplaint({ ...goodComplaint, type: "XYZ" }).error);
check("complaint bad booking id rejected", !!validateComplaint({ ...goodComplaint, bookingId: "XYZ" }).error);
check("complaint honeypot spam", validateComplaint({ ...goodComplaint, website: "x" }).spam === true);
check("complaint whatsapp + mailto carry ids", decodeURIComponent(complaintWhatsappUrl({ ...compres.data, complaintId: "VCC-CMP-261220-ABC234" }))
  .includes("Complaint ID: VCC-CMP-261220-ABC234") &&
  decodeURIComponent(complaintWhatsappUrl(compres.data)).includes("Booking ID: VCC-261220-K7M4P9") &&
  complaintMailtoUrl(compres.data).startsWith("mailto:vashucarcarrier@gmail.com"));

// ---- booking IDs ----
const ID_RE = /^VCC-\d{6}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
check("booking id format", ID_RE.test(makeId("VCC")));
check("complaint id format", /^VCC-CMP-\d{6}-[A-Z0-9]{6}$/.test(makeId("VCC-CMP")));
const idSet = new Set(Array.from({ length: 300 }, () => makeId("VCC")));
check("booking ids unique across 300 calls", idSet.size === 300);
check("enquiry whatsapp carries booking id",
  decodeURIComponent(whatsappUrl({ ...good, bookingId: "VCC-261220-K7M4P9" })).includes("Booking ID: VCC-261220-K7M4P9"));
check("success UI copy button + localStorage", appSrc.includes("data-copy-id") &&
  appSrc.includes("vcc_booking_id") && appSrc.includes("VCC_makeId") && appSrc.includes("Save this ID"));
const chatRoute = chat.replyFor("car Kanpur se Delhi bhejni hai", {});
check("chatbot handoff has booking id", ID_RE.test(chatRoute.bookingId || "") &&
  chatRoute.text.includes(chatRoute.bookingId) &&
  decodeURIComponent(chatRoute.links[0].url).includes("Booking ID: " + chatRoute.bookingId));
check("chatbot complaint intent", chat.replyFor("complaint karni hai", {}).links.some(l => l.url === "/support"));
check("chatbot callback intent", /call back|callback/i.test(chat.replyFor("mujhe call karo", {}).text));
check("chatbot track intent", chat.replyFor("meri booking ka update chahiye", {}).links
  .some(l => decodeURIComponent(l.url).includes("update chahiye")));
check("chatbot complaint hindi", chat.replyFor("शिकायत है", {}).links.some(l => l.url === "/support"));

// ---- brand asset API serves real PNG ----
let served = null;
const mockRes = { statusCode: 0, headers: {},
  setHeader(k, v) { this.headers[k] = v; },
  status(c) { this.statusCode = c; return this; },
  send(b) { served = b; return this; },
  json(o) { served = o; return this; } };
brandAsset({ query: { name: "og" } }, mockRes);
check("brand-asset og is PNG 1200x630", Buffer.isBuffer(served) && served[0] === 0x89 &&
  served.readUInt32BE(16) === 1200 && served.readUInt32BE(20) === 630 &&
  mockRes.headers["Content-Type"] === "image/png");
brandAsset({ query: { name: "nope" } }, mockRes);
check("brand-asset unknown 404", mockRes.statusCode === 404);


// ---- gallery media ----
check("gallery on home", html.index.includes('id="gallery"') && html.index.includes("/api/media?name=porsche-in-carrier.webp"));
check("gallery videos tap-to-play", (html.index.match(/preload="none"/g)||[]).length>=2 && !html.index.includes("autoplay"));
check("gallery on car transport", html["car-transport"].includes('id="gallery"'));


// ---- extra move options ----
check("office/furniture/commercial options on home form", ["Office Shifting","Furniture / Heavy Items","Commercial Goods","Other / Something Else"].every(o=>html.index.includes("<option>"+o+"</option>")));
check("extra options on support+reviews", html.support.includes("Office Shifting") && html.reviews.includes("Commercial Goods"));

// ---- security hardening ----
const vcfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const secHeaders = Object.fromEntries(vcfg.headers.flatMap(h=>h.headers).map(h=>[h.key,h.value]));
check("security: CSP present, no unsafe script", (secHeaders["Content-Security-Policy"]||"").includes("default-src 'self'") && !secHeaders["Content-Security-Policy"].includes("script-src 'self' 'unsafe-inline'"));
check("security: permissions policy present", (secHeaders["Permissions-Policy"]||"").includes("camera=()"));
check("security: lib/tests not public", (vcfg.redirects||[]).some(r=>r.source.startsWith("/lib/")) && (vcfg.redirects||[]).some(r=>r.source.startsWith("/tests/")));
check("security: angle brackets stripped from enquiry", !validateEnquiry({...good, name:"<b>Test</b>"}).data.name.includes("<"));


// ---- Route landing pages ----
const routeInfo = {
  "kanpur-to-delhi-car-transport": ["Kanpur","Delhi","1423, Hanumant Vihar, Naubasta, Kanpur, Uttar Pradesh 208021"],
  "kanpur-to-mumbai-car-transport": ["Kanpur","Mumbai","1423, Hanumant Vihar, Naubasta, Kanpur, Uttar Pradesh 208021"],
  "kanpur-to-bengaluru-car-transport": ["Kanpur","Bengaluru","1423, Hanumant Vihar, Naubasta, Kanpur, Uttar Pradesh 208021"],
  "lucknow-to-delhi-car-transport": ["Lucknow","Delhi","E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012"],
  "lucknow-to-mumbai-car-transport": ["Lucknow","Mumbai","E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012"],
  "lucknow-to-hyderabad-car-transport": ["Lucknow","Hyderabad","E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow, Uttar Pradesh 226012"],
};
const routeTitles = new Set(), routeDescs = new Set();
for (const slug of routePages) {
  const [from, to, office] = routeInfo[slug];
  const h = html[slug];
  const title = (h.match(/<title>(.*?)<\/title>/) || [])[1] || "";
  const desc = (h.match(/name="description" content="([^"]+)"/) || [])[1] || "";
  routeTitles.add(title); routeDescs.add(desc);
  check(`route ${slug}: title names route`, title.includes(`${from} to ${to} Car Transport`));
  check(`route ${slug}: meta description names route`, desc.includes(`from ${from} to ${to}`));
  check(`route ${slug}: canonical + og url exact`, h.includes(`rel="canonical" href="https://vashucarcarrier.in/${slug}"`) &&
    h.includes(`property="og:url" content="https://vashucarcarrier.in/${slug}"`));
  check(`route ${slug}: H1 names route`, h.includes(`<h1>${from} to ${to} car transport</h1>`));
  check(`route ${slug}: pickup office address`, h.includes(office));
  check(`route ${slug}: enquiry form prefilled route`, h.includes('form class="enquiry"') &&
    h.includes(`name="pickup" required value="${from}"`) && h.includes(`name="delivery" required value="${to}"`));
  check(`route ${slug}: whatsapp CTA prefilled route`,
    h.includes(encodeURIComponent(`car transport from ${from} to ${to}`)));
  check(`route ${slug}: honest price/advance/insurance`, h.includes("50% advance") &&
    /price[^<]{0,80}(call or WhatsApp|distance)/i.test(h) && h.includes("Insurance details are explained on request") &&
    !/insurance (is )?included|free insurance/i.test(h));
  check(`route ${slug}: no invented delivery days`, !/\b\d+\s*(-|to)?\s*\d*\s*days?\b/i.test(h.replace(/24\/7/g,"")));
  check(`route ${slug}: documents section`, h.includes("Documents to keep ready") && h.includes("registration certificate (RC)"));
  check(`route ${slug}: route FAQ`, h.includes(`${from} to ${to} car transport questions`) &&
    h.includes(`How much does ${from} to ${to} car transport cost?`));
  check(`route ${slug}: links car-transport/routes/contact`,
    h.includes('href="/car-transport"') && h.includes('href="/routes"') && h.includes('href="/contact"'));
  check(`route ${slug}: links other 5 route pages`,
    routePages.filter(o => o !== slug).every(o => h.includes(`href="/${o}"`)));
  check(`route ${slug}: chat + sticky + instagram`, h.includes("chat-panel") && h.includes("sticky-actions") &&
    h.includes("instagram.com/vashucarcarrier"));
  check(`route ${slug}: no GST/Facebook/GPS/price`, !/GSTIN|facebook\.com|GPS|live tracking/i.test(h) && !/₹\s?\d/.test(h));
  check(`routes page links ${slug}`, html.routes.includes(`href="/${slug}"`));
  check(`sitemap lists ${slug}`, sitemap.includes(`https://vashucarcarrier.in/${slug}`));
}
check("route pages: unique titles", routeTitles.size === routePages.length);
check("route pages: unique meta descriptions", routeDescs.size === routePages.length);
check("route pages: 20+ years + own vehicles", routePages.every(slug =>
  html[slug].includes("20+") && html[slug].includes("own vehicles")));

// ---- Clickable route cards -> prefilled enquiry form ----
{
  const cards = [...html.routes.matchAll(/data-route-pickup="([^"]*)" data-route-delivery="([^"]*)"/g)];
  check("routes: all 60 route cards clickable", cards.length === 60);
  check("routes: no plain non-clickable route tags left",
    !/<li>[A-Za-z ]+ <b>→<\/b> [A-Za-z ]+<\/li>/.test(html.routes));
  check("routes: card hrefs carry pickup/delivery to #enquiry",
    cards.filter(c => c[1]).every(c =>
      html.routes.includes(`href="/routes?pickup=${encodeURIComponent(c[1])}&delivery=${encodeURIComponent(c[2])}#enquiry"`)));
  check("routes: enquiry form anchor present", html.routes.includes('id="enquiry"'));
  const homeCards = [...html.index.matchAll(/data-route-pickup="([^"]*)"/g)];
  check("home: all 12 route cards clickable", homeCards.length === 12 &&
    html.index.includes('id="enquiry"'));
  check("app.js: route click fills pickup/delivery + scrolls",
    appJs.includes("fillRouteForm") && appJs.includes("data-route-pickup") &&
    appJs.includes('querySelector(\'[name="pickup"]\')') &&
    appJs.includes("scrollIntoView") && appJs.includes("URLSearchParams"));
  check("css: route cards hover/focus + enquiry scroll margin",
    css.includes(".route-tags li:hover") && css.includes("#enquiry{scroll-margin-top"));
}

// ---- SEO landing pages (city / search intent) ----
{
  const seoInfo = {
    "car-transport-kanpur": ["Car Transport", "Kanpur"],
    "car-transport-lucknow": ["Car Transport", "Lucknow"],
    "packers-and-movers-kanpur": ["Household Shifting", "Kanpur"],
    "packers-and-movers-lucknow": ["Household Shifting", "Lucknow"],
    "bike-transport-kanpur": ["Bike Transport", "Kanpur"],
    "household-shifting-kanpur": ["Household Shifting", "Kanpur"],
    "pet-transfer-kanpur": ["Pet Transfer", "Kanpur"],
    "vehicle-transport-india": ["Car Transport", null],
    "car-shifting-charges": ["Car Transport", null],
    "car-transport-near-me": ["Car Transport", null],
  };
  const titles = new Set(), descs = new Set(), h1s = new Set();
  for (const slug of seoPages) {
    const [service, pickup] = seoInfo[slug];
    const h = html[slug];
    const title = (h.match(/<title>(.*?)<\/title>/) || [])[1] || "";
    const desc = (h.match(/name="description" content="([^"]+)"/) || [])[1] || "";
    const h1 = (h.match(/<h1>(.*?)<\/h1>/) || [])[1] || "";
    titles.add(title); descs.add(desc); h1s.add(h1);
    check(`seo ${slug}: canonical + og url exact`,
      h.includes(`rel="canonical" href="https://vashucarcarrier.in/${slug}"`) &&
      h.includes(`property="og:url" content="https://vashucarcarrier.in/${slug}"`));
    check(`seo ${slug}: enquiry form, service preselected`,
      h.includes('form class="enquiry"') && h.includes(`<option selected>${service}</option>`));
    check(`seo ${slug}: pickup ${pickup ? "prefilled " + pickup : "left for user"}`,
      pickup ? h.includes(`name="pickup" required value="${pickup}"`)
             : h.includes('name="pickup" required placeholder='));
    check(`seo ${slug}: FAQ section + FAQ schema`,
      h.includes('details class="faq"') && h.includes('"@type": "FAQPage"') || h.includes('"@type":"FAQPage"'));
    check(`seo ${slug}: honest price/advance/insurance`,
      h.includes("50% advance") && /price[^<]{0,90}(call or WhatsApp|distance)/i.test(h) &&
      h.includes("Insurance details are explained on request") &&
      !/insurance (is )?included|free insurance/i.test(h));
    check(`seo ${slug}: real facts (20+ years, own vehicles, PAN India)`,
      h.includes("20+") && h.includes("own vehicles") &&
      h.includes("anywhere in India to anywhere in India"));
    check(`seo ${slug}: offices + all numbers`,
      h.includes("Hanumant Vihar") && h.includes("Maan Sarovar Yojna") &&
      h.includes("93050 32260") && h.includes("88999 96680") && h.includes("70684 32513"));
    check(`seo ${slug}: no GST/Facebook/GPS/invented price`,
      !/GSTIN|\bGST\b|facebook\.com|GPS|live tracking/i.test(h) && !/₹\s?\d/.test(h));
    check(`seo ${slug}: chat + sticky + instagram`,
      h.includes("chat-panel") && h.includes("sticky-actions") &&
      h.includes("instagram.com/vashucarcarrier"));
    check(`seo ${slug}: substantial unique copy`, h.length > 15000);
    check(`home links ${slug}`, html.index.includes(`href="/${slug}"`));
    check(`routes links ${slug}`, html.routes.includes(`href="/${slug}"`));
    check(`sitemap lists ${slug}`, sitemap.includes(`https://vashucarcarrier.in/${slug}`));
  }
  check("seo pages: unique titles", titles.size === seoPages.length);
  check("seo pages: unique meta descriptions", descs.size === seoPages.length);
  check("seo pages: unique H1s", h1s.size === seoPages.length);
  check("sitemap: 29 urls total", (sitemap.match(/<loc>/g) || []).length === 29);
  check("car-transport links city/charges pages",
    ["car-transport-kanpur","car-transport-lucknow","vehicle-transport-india","car-shifting-charges","car-transport-near-me"]
      .every(s => html["car-transport"].includes(`href="/${s}"`)));
  check("bike-transport links bike-kanpur", html["bike-transport"].includes('href="/bike-transport-kanpur"'));
  check("household links household/packers pages",
    ["household-shifting-kanpur","packers-and-movers-kanpur","packers-and-movers-lucknow"]
      .every(s => html["household-shifting"].includes(`href="/${s}"`)));
  check("pet links pet-kanpur", html["pet-transfer"].includes('href="/pet-transfer-kanpur"'));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
