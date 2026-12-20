// Enquiry API for Vashu Car Carrier.
// Validates the enquiry, then returns a prefilled WhatsApp deep link so the
// customer sends the full enquiry straight to the business number.
// Optional: set ENQUIRY_WEBHOOK_URL in Vercel env to also POST each enquiry
// to your own endpoint (for example a sheet/logger) later.

const WHATSAPP_NUMBER = "919305032260";
const SERVICES = ["Car Transport", "Bike Transport", "Pet Transfer", "Household Shifting", "Other"];

// Best-effort in-memory rate limit (per warm serverless instance).
const hits = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 12;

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

export function validateEnquiry(input) {
  const data = {
    name: clean(input.name, 80),
    mobile: clean(input.mobile, 20).replace(/[\s-]/g, ""),
    service: clean(input.service, 40),
    pickup: clean(input.pickup, 80),
    delivery: clean(input.delivery, 80),
    date: clean(input.date, 20),
    details: clean(input.details, 600),
    website: clean(input.website, 100) // honeypot, humans leave it empty
  };

  if (data.website) return { spam: true };
  if (data.name.length < 2) return { error: "Please enter your name." };

  const mobile = data.mobile.replace(/^\+91/, "").replace(/^91(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return { error: "Please enter a correct 10-digit mobile number." };
  }
  data.mobile = mobile;

  if (!SERVICES.includes(data.service)) return { error: "Please choose a service." };
  if (data.pickup.length < 2) return { error: "Please enter the pickup city." };
  if (data.delivery.length < 2) return { error: "Please enter the delivery city." };
  if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
    return { error: "Please choose a valid date." };
  }
  return { data };
}

export function whatsappUrl(data) {
  const lines = [
    "Hello Vashu Car Carrier, I want a price quote.",
    "Name: " + data.name,
    "Mobile: " + data.mobile,
    "Service: " + data.service,
    "Pickup city: " + data.pickup,
    "Delivery city: " + data.delivery
  ];
  if (data.date) lines.push("Preferred date: " + data.date);
  if (data.details) lines.push("Details: " + data.details);
  return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(lines.join("\n"));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
    .split(",")[0].trim();
  if (rateLimited(ip)) {
    return res.status(429).json({
      ok: false,
      error: "Too many enquiries from this connection. Please call or WhatsApp us directly."
    });
  }

  let input = req.body;
  if (typeof input === "string") {
    try { input = JSON.parse(input); } catch { input = {}; }
  }
  if (!input || typeof input !== "object") input = {};

  const result = validateEnquiry(input);
  if (result.spam) {
    // Pretend success so bots learn nothing.
    return res.status(200).json({ ok: true, whatsappUrl: "https://wa.me/" + WHATSAPP_NUMBER });
  }
  if (result.error) return res.status(400).json({ ok: false, error: result.error });

  const data = result.data;

  if (process.env.ENQUIRY_WEBHOOK_URL) {
    try {
      await fetch(process.env.ENQUIRY_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, receivedAt: new Date().toISOString() })
      });
    } catch {
      // The WhatsApp flow still works even if the webhook is down.
    }
  }

  return res.status(200).json({
    ok: true,
    message: "Enquiry received. Continue on WhatsApp to get your price.",
    whatsappUrl: whatsappUrl(data)
  });
}
