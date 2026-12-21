// Review API for Vashu Car Carrier — one-tap owner approval.
// Flow: customer submits -> stored pending in Vercel Blob -> WhatsApp message
// to owner carries Approve/Reject links -> owner taps a link, enters the
// owner PIN (REVIEW_ADMIN_PIN_HASH env, SHA-256 hex) -> review is published
// instantly (or deleted on reject). Links are HMAC-signed with
// REVIEW_SECRET env and expire in 7 days, and the PIN means the customer
// (who sees the WhatsApp text they send) cannot approve their own review.
// Without storage/PIN/secret env set, falls back to the old WhatsApp-only
// approval message so nothing breaks before setup.

import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { makeId } from "./enquiry.js";
import { storageConfigured, savePending, decideReview, listApproved, publicReview } from "../lib/review-store.js";
import seedReviews from "../lib/seed-reviews.js";

const OWNER_WHATSAPP = "919305032260";
const SITE = "https://vashucarcarrier.in";
const SERVICES = ["Car Transport", "Bike Transport", "Pet Transfer", "Household Shifting", "Office Shifting", "Furniture / Heavy Items", "Commercial Goods", "Other / Something Else", "Other"];
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const hits = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 8;
function rateLimited(ip, max = MAX_HITS) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

function clean(value, max) {
  return String(value == null ? "" : value).trim().replace(/[<>]/g, "").replace(/\s+/g, " ").slice(0, max);
}

export function validateReview(input) {
  const rating = Number(input.rating);
  const data = {
    rating,
    name: clean(input.name, 80),
    city: clean(input.city, 80),
    service: clean(input.service, 40),
    route: clean(input.route, 120),
    text: clean(input.text, 1000),
    mobile: clean(input.mobile, 20).replace(/[\s-]/g, ""),
    website: clean(input.website, 100) // honeypot
  };
  if (data.website) return { spam: true };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Please choose a star rating from 1 to 5." };
  }
  if (data.name.length < 2) return { error: "Please enter your name." };
  if (data.city.length < 2) return { error: "Please enter your city." };
  if (!SERVICES.includes(data.service)) return { error: "Please choose the service you used." };
  if (data.text.length < 10) return { error: "Please write a few words about your experience." };
  if (/https?:\/\/|www\./i.test(data.text)) return { error: "Please remove links from your review." };
  if (data.mobile) {
    const mobile = data.mobile.replace(/^\+91/, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(mobile)) return { error: "Mobile number looks incorrect. Fix it or leave it empty." };
    data.mobile = mobile;
  }
  return { data };
}

export function approvalConfigured(env = process.env) {
  return storageConfigured(env) && Boolean(env.REVIEW_SECRET) && Boolean(env.REVIEW_ADMIN_PIN_HASH);
}

export function signToken(reviewId, action, exp, env = process.env) {
  return createHmac("sha256", env.REVIEW_SECRET || "")
    .update(reviewId + "." + action + "." + exp).digest("base64url");
}

export function verifyToken(reviewId, action, exp, token, env = process.env) {
  if (!env.REVIEW_SECRET || !reviewId || !exp || !token) return false;
  if (Date.now() > Number(exp)) return false;
  const expected = Buffer.from(signToken(reviewId, action, exp, env));
  const given = Buffer.from(String(token));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function pinOk(pin, env = process.env) {
  if (!env.REVIEW_ADMIN_PIN_HASH || !pin) return false;
  const hash = createHash("sha256").update(String(pin)).digest("hex");
  const a = Buffer.from(hash), b = Buffer.from(env.REVIEW_ADMIN_PIN_HASH.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

export function decisionUrl(reviewId, action, env = process.env) {
  const exp = Date.now() + TOKEN_TTL_MS;
  const token = signToken(reviewId, action, exp, env);
  return SITE + "/api/review?action=" + action + "&id=" + encodeURIComponent(reviewId) +
    "&exp=" + exp + "&token=" + token;
}

export function reviewWhatsappUrl(data, env = process.env) {
  const stars = "★".repeat(data.rating) + "☆".repeat(5 - data.rating);
  const lines = [
    "New website review for approval — Vashu Car Carrier",
    ...(data.reviewId ? ["Review ID: " + data.reviewId] : []),
    "Rating: " + stars + " (" + data.rating + "/5)",
    "Name: " + data.name,
    "City: " + data.city,
    "Service: " + data.service
  ];
  if (data.route) lines.push("Route: " + data.route);
  lines.push("Review: " + data.text);
  if (data.mobile) lines.push("Mobile (not for display): " + data.mobile);
  if (data.reviewId && approvalConfigured(env)) {
    lines.push("", "✅ APPROVE (PIN lagega): " + decisionUrl(data.reviewId, "approve", env));
    lines.push("❌ REJECT (PIN lagega): " + decisionUrl(data.reviewId, "reject", env));
  } else {
    lines.push("Reply APPROVE to publish this review on the website.");
  }
  return "https://wa.me/" + OWNER_WHATSAPP + "?text=" + encodeURIComponent(lines.join("\n"));
}

function esc(s) {
  return String(s || "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function decisionPage(action, id, exp, token, message) {
  const approve = action === "approve";
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>" + (approve ? "Approve" : "Reject") + " review — Vashu Car Carrier</title>" +
    "<style>body{font-family:system-ui,sans-serif;background:#0b1f3a;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:1rem}" +
    ".card{background:#fff;color:#12233d;border-radius:16px;padding:1.5rem;max-width:380px;width:100%}" +
    "input{width:100%;font-size:1.4rem;letter-spacing:.3em;text-align:center;padding:.7rem;border:2px solid #ccd6e4;border-radius:10px;box-sizing:border-box}" +
    "button{width:100%;margin-top:1rem;padding:.9rem;font-size:1.05rem;font-weight:700;border:0;border-radius:10px;color:#fff;background:" +
    (approve ? "#1a9e54" : "#d63a2f") + "}.err{color:#d63a2f;font-weight:600}</style></head><body>" +
    "<form class=\"card\" method=\"POST\" action=\"/api/review\">" +
    "<h2>" + (approve ? "✅ Review approve karein?" : "❌ Review reject karein?") + "</h2>" +
    "<p>Review ID: <b>" + esc(id) + "</b></p>" +
    (message ? "<p class=\"err\">" + esc(message) + "</p>" : "") +
    "<p>Owner PIN daliye:</p>" +
    "<input name=\"pin\" type=\"password\" inputmode=\"numeric\" autocomplete=\"off\" required autofocus>" +
    "<input type=\"hidden\" name=\"action\" value=\"" + esc(action) + "\">" +
    "<input type=\"hidden\" name=\"id\" value=\"" + esc(id) + "\">" +
    "<input type=\"hidden\" name=\"exp\" value=\"" + esc(exp) + "\">" +
    "<input type=\"hidden\" name=\"token\" value=\"" + esc(token) + "\">" +
    "<button type=\"submit\">" + (approve ? "Approve — site par lagao" : "Reject — hata do") + "</button>" +
    "</form></body></html>";
}

function resultPage(title, body) {
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(title) +
    "</title><style>body{font-family:system-ui,sans-serif;background:#0b1f3a;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:1rem;text-align:center}" +
    "a{color:#ffb25e;font-weight:700}</style></head><body><div><h2>" + esc(title) + "</h2><p>" + esc(body) +
    "</p><p><a href=\"/reviews\">Reviews page dekhein</a></p></div></body></html>";
}

async function readBody(req) {
  let input = req.body;
  if (typeof input === "string") {
    try { input = JSON.parse(input); }
    catch { input = Object.fromEntries(new URLSearchParams(input)); }
  }
  return input && typeof input === "object" ? input : {};
}

export default async function handler(req, res) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
    .split(",")[0].trim();
  const q = req.query || {};

  // Public list of approved reviews (seed + Blob), mobile never included.
  if (req.method === "GET" && q.action === "list") {
    let stored = [];
    if (storageConfigured()) {
      try { stored = await listApproved(); } catch (e) { console.error("review listApproved failed:", e && e.message); stored = []; }
    }
    const seen = new Set();
    const reviews = [...stored, ...seedReviews.map(publicReview)]
      .filter((r) => !seen.has(r.reviewId) && seen.add(r.reviewId));
    res.setHeader("Cache-Control", "public, max-age=60");
    return res.status(200).json({ ok: true, reviews });
  }

  // Owner taps Approve/Reject link -> PIN page.
  if (req.method === "GET" && (q.action === "approve" || q.action === "reject")) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    if (!approvalConfigured()) {
      return res.status(503).send(resultPage("Setup pending",
        "Review approval setup abhi pura nahi hai. Priyanshu ko batayein."));
    }
    if (!verifyToken(q.id, q.action, q.exp, q.token)) {
      return res.status(403).send(resultPage("Link expired / galat hai",
        "Ye approval link expire ho gaya hai ya sahi nahi hai."));
    }
    return res.status(200).send(decisionPage(q.action, q.id, q.exp, q.token));
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }

  const input = await readBody(req);

  // Owner submits PIN -> publish or delete.
  if (input.action === "approve" || input.action === "reject") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    if (rateLimited("pin:" + ip, 10)) {
      return res.status(429).send(resultPage("Bahut try ho gaya", "Thodi der baad phir try karein."));
    }
    if (!approvalConfigured() || !verifyToken(input.id, input.action, input.exp, input.token)) {
      return res.status(403).send(resultPage("Link expired / galat hai",
        "Ye approval link expire ho gaya hai ya sahi nahi hai."));
    }
    if (!pinOk(input.pin)) {
      return res.status(401).send(decisionPage(input.action, input.id, input.exp, input.token,
        "PIN galat hai, phir try karein."));
    }
    try {
      const result = await decideReview(String(input.id), input.action);
      if (result.notFound) {
        return res.status(404).send(resultPage("Review nahi mila",
          "Ye review pehle hi approve/reject ho chuka hai ya expire ho gaya hai."));
      }
      if (input.action === "approve") {
        return res.status(200).send(resultPage("✅ Review live ho gaya!",
          "Review website ke Reviews page par aa gaya hai."));
      }
      return res.status(200).send(resultPage("❌ Review reject ho gaya",
        "Review hata diya gaya hai, site par nahi aayega."));
    } catch (e) {
      console.error("review decide failed:", e && e.message);
      return res.status(500).send(resultPage("Kuch gadbad ho gayi",
        "Dobara try karein, ya Priyanshu ko batayein."));
    }
  }

  // Customer submits a review.
  if (rateLimited(ip)) {
    return res.status(429).json({ ok: false, error: "Too many reviews from this connection. Please try later." });
  }
  const result = validateReview(input);
  if (result.spam) return res.status(200).json({ ok: true, status: "submitted_for_approval" });
  if (result.error) return res.status(400).json({ ok: false, error: result.error });

  result.data.reviewId = makeId("VCC-REV");
  result.data.receivedAt = new Date().toISOString();
  let stored = false;
  if (approvalConfigured()) {
    try { await savePending(result.data); stored = true; } catch (e) { console.error("review savePending failed:", e && e.message); stored = false; }
  }
  if (process.env.REVIEW_WEBHOOK_URL) {
    try {
      await fetch(process.env.REVIEW_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...result.data, status: "pending" })
      });
    } catch { /* WhatsApp approval flow still works */ }
  }

  return res.status(200).json({
    ok: true,
    status: "submitted_for_approval",
    stored,
    reviewId: result.data.reviewId,
    message: "Thank you. Your review is submitted for approval and will appear on the site once approved.",
    whatsappUrl: reviewWhatsappUrl(result.data)
  });
}
