// Review submission API for Vashu Car Carrier.
// Moderation flow: a valid review is NOT published instantly. The API returns
// a prefilled WhatsApp message to the owner with the full review for approval.
// Approved reviews are added to assets/reviews.json (see README) and then
// render on the site. This keeps spam/abuse off the public page.

import { makeId } from "./enquiry.js";

const OWNER_WHATSAPP = "919305032260";
const SERVICES = ["Car Transport", "Bike Transport", "Pet Transfer", "Household Shifting", "Other"];

const hits = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 8;
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > MAX_HITS;
}

function clean(value, max) {
  return String(value == null ? "" : value).trim().replace(/\s+/g, " ").slice(0, max);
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

export function reviewWhatsappUrl(data) {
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
  lines.push("Reply APPROVE to publish this review on the website.");
  return "https://wa.me/" + OWNER_WHATSAPP + "?text=" + encodeURIComponent(lines.join("\n"));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
    .split(",")[0].trim();
  if (rateLimited(ip)) {
    return res.status(429).json({ ok: false, error: "Too many reviews from this connection. Please try later." });
  }
  let input = req.body;
  if (typeof input === "string") {
    try { input = JSON.parse(input); } catch { input = {}; }
  }
  if (!input || typeof input !== "object") input = {};

  const result = validateReview(input);
  if (result.spam) return res.status(200).json({ ok: true, status: "submitted_for_approval" });
  if (result.error) return res.status(400).json({ ok: false, error: result.error });

  result.data.reviewId = makeId("VCC-REV");
  if (process.env.REVIEW_WEBHOOK_URL) {
    try {
      await fetch(process.env.REVIEW_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...result.data, status: "pending", receivedAt: new Date().toISOString() })
      });
    } catch { /* WhatsApp approval flow still works */ }
  }

  return res.status(200).json({
    ok: true,
    status: "submitted_for_approval",
    reviewId: result.data.reviewId,
    message: "Thank you. Your review is submitted for approval and will appear on the site once approved.",
    whatsappUrl: reviewWhatsappUrl(result.data)
  });
}
