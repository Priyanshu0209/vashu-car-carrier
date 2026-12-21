// Customer complaint / support API for Vashu Car Carrier.
// A valid complaint returns prefilled WhatsApp + email handoff links to the
// owner. Nothing is stored server-side and no response-time promise is made.

import { makeId } from "./enquiry.js";

const OWNER_WHATSAPP = "919305032260";
const OWNER_EMAIL = "vashucarcarrier@gmail.com";
const SERVICES = ["Car Transport", "Bike Transport", "Pet Transfer", "Household Shifting", "Office Shifting", "Furniture / Heavy Items", "Commercial Goods", "Other / Something Else", "Other"];
const TYPES = ["Delay in pickup/delivery", "Damage to goods/vehicle", "Price or payment issue",
  "Staff behaviour", "Booking change/cancellation", "Other"];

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
  return String(value == null ? "" : value).trim().replace(/[<>]/g, "").replace(/\s+/g, " ").slice(0, max);
}

export function validateComplaint(input) {
  const data = {
    name: clean(input.name, 80),
    mobile: clean(input.mobile, 20).replace(/[\s-]/g, ""),
    service: clean(input.service, 40),
    type: clean(input.type, 60),
    route: clean(input.route, 120),
    date: clean(input.date, 20),
    details: clean(input.details, 1500),
    bookingId: clean(input.bookingId, 30).toUpperCase(),
    website: clean(input.website, 100) // honeypot
  };
  if (data.website) return { spam: true };
  if (data.name.length < 2) return { error: "Please enter your name." };
  const mobile = data.mobile.replace(/^\+91/, "").replace(/^91(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(mobile)) return { error: "Please enter a correct 10-digit mobile number." };
  data.mobile = mobile;
  if (!SERVICES.includes(data.service)) return { error: "Please choose the service." };
  if (!TYPES.includes(data.type)) return { error: "Please choose the complaint type." };
  if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return { error: "Booking date looks incorrect." };
  if (data.details.length < 10) return { error: "Please describe the problem in a few words." };
  if (data.bookingId && !/^VCC(-[A-Z]{2,3})?-\d{6}-[A-Z0-9]{6}$/.test(data.bookingId)) {
    return { error: "Booking ID looks incorrect. Check it or leave it empty." };
  }
  if (/https?:\/\/|www\./i.test(data.details)) return { error: "Please remove links from the description." };
  return { data };
}

export function complaintText(data) {
  const lines = [
    "Customer complaint — Vashu Car Carrier website",
    ...(data.complaintId ? ["Complaint ID: " + data.complaintId] : []),
    ...(data.bookingId ? ["Booking ID: " + data.bookingId] : []),
    "Name: " + data.name,
    "Mobile: " + data.mobile,
    "Service: " + data.service,
    "Complaint type: " + data.type
  ];
  if (data.route) lines.push("Route: " + data.route);
  if (data.date) lines.push("Booking date: " + data.date);
  lines.push("Details: " + data.details);
  lines.push("Please contact me about this.");
  return lines.join("\n");
}

export function complaintWhatsappUrl(data) {
  return "https://wa.me/" + OWNER_WHATSAPP + "?text=" + encodeURIComponent(complaintText(data));
}

export function complaintMailtoUrl(data) {
  return "mailto:" + OWNER_EMAIL +
    "?subject=" + encodeURIComponent("Customer complaint — " + data.type) +
    "&body=" + encodeURIComponent(complaintText(data));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
    .split(",")[0].trim();
  if (rateLimited(ip)) {
    return res.status(429).json({ ok: false, error: "Too many complaints from this connection. Please call or WhatsApp us directly." });
  }
  let input = req.body;
  if (typeof input === "string") {
    try { input = JSON.parse(input); } catch { input = {}; }
  }
  if (!input || typeof input !== "object") input = {};

  const result = validateComplaint(input);
  if (result.spam) return res.status(200).json({ ok: true, status: "received" });
  if (result.error) return res.status(400).json({ ok: false, error: result.error });

  result.data.complaintId = makeId("VCC-CMP");
  if (process.env.COMPLAINT_WEBHOOK_URL) {
    try {
      await fetch(process.env.COMPLAINT_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...result.data, status: "complaint", receivedAt: new Date().toISOString() })
      });
    } catch { /* WhatsApp/email handoff still works */ }
  }

  return res.status(200).json({
    ok: true,
    status: "ready_to_send",
    complaintId: result.data.complaintId,
    message: "Your complaint is ready. Send it on WhatsApp or email and our team will contact you.",
    whatsappUrl: complaintWhatsappUrl(result.data),
    mailtoUrl: complaintMailtoUrl(result.data)
  });
}
