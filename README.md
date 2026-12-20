# Vashu Car Carrier — Official Website

Car transport, bike transport, pet transfer and household shifting across India.
Offices in Kanpur and Lucknow. Founded by Harsh Dixit and Shiva Dixit.

- Phone / WhatsApp (24/7 enquiry): +91 93050 32260, +91 88999 96680
- Kanpur office: 1423, Hanumant Vihar, Naubasta, Kanpur, Uttar Pradesh 208021
- Planned domain: **vashucarcarrier.in** (canonical URLs and sitemap already point to it)

## Stack

Dependency-light and fast, so it deploys cleanly on Vercel and loads quickly on mobile:

- Static multi-page HTML/CSS/JS (no framework, no build step)
- Vercel serverless backend: `api/enquiry.js` (validation, honeypot, rate limit,
  returns a prefilled WhatsApp deep link) and `api/health.js`
- `vercel.json` enables clean URLs (`/car-transport`, `/routes`, …) and security headers

## Pages

Home (quote form above the fold), Car Transport, Bike Transport, Pet Transfer,
Household Shifting, Routes, About, FAQ, Contact, Privacy Policy, Terms, 404.

## Run locally

```bash
npx serve .          # static pages
npm test             # API + site checks (node tests/run-tests.mjs)
```

The enquiry API runs on Vercel (`/api/enquiry`). Locally the form falls back to
building the WhatsApp link in the browser, so no enquiry is ever lost.

## Environment variables (Vercel → Settings → Environment Variables)

| Variable | Purpose |
| --- | --- |
| `ENQUIRY_WEBHOOK_URL` | Optional. If set, every valid enquiry is also POSTed as JSON to this URL (for example a Google Sheet logger or CRM). Leave unset to use WhatsApp only. |

## Going live checklist

1. **Domain** — buy `vashucarcarrier.in`, then in Vercel: Project → Settings →
   Domains → add `vashucarcarrier.in` and `www.vashucarcarrier.in`, and set the
   DNS records Vercel shows at the registrar. Canonicals/sitemap already use the domain.
2. **Google Search Console** — add the domain property, verify via DNS, submit
   `https://vashucarcarrier.in/sitemap.xml`.
3. **Google Business Profile** — create/claim the listing for each office with the
   exact name "Vashu Car Carrier", same phone numbers and address as this site,
   and add the website URL. Verification is done by the business owner.
4. **AdSense (earning from ads)** — ad slots are already placed on the site and
   stay empty until approved. After the domain is live with real traffic:
   apply at Google AdSense, then (a) paste the publisher ID into
   `assets/config.js` (`adsensePublisherId`), and (b) replace `ads.txt` with the
   line AdSense provides. Ads only load when a real publisher ID is configured.
   Approval is Google's decision and normally needs an established site with
   original content and traffic — it is not instant.
5. **Email** — no email is shown on the site yet because none was provided.
   Once a business email exists, add it to the footer/contact page and schema.

## Pending details to fill in later

- Lucknow office PIN code (address published: E-4/447, Sector 'O', Maan Sarovar Yojna, Lucknow — PIN not yet provided)
- Business email address
- GST number (only if the owners want it displayed)
- Real photos of vehicles/team/offices and a logo file, if available
- Customer reviews (only real ones, with permission)
- Facebook link, if created (YouTube and Instagram are live on the site)

Nothing on the site invents prices, reviews, certifications, tracking or
insurance cover: prices are quoted on call/WhatsApp by distance, booking is
confirmed with 50% advance, and insurance details are explained on request.

## Customer reviews & moderation

- Customers submit reviews on `/reviews` (star rating, name, city, service,
  route, text, optional mobile that is never displayed).
- `api/review.js` validates the submission (rating 1–5, no links, honeypot,
  rate limit) and returns a prefilled WhatsApp message to the owner
  (+91 93050 32260) containing the full review. **Nothing is published
  automatically** — this is the spam/abuse guard.
- To publish an approved review, add an entry to `assets/reviews.json` and
  redeploy (push to GitHub; Vercel redeploys automatically):

```json
[
  {
    "rating": 5,
    "name": "Customer Name",
    "city": "Kanpur",
    "service": "Car Transport",
    "route": "Kanpur to Delhi",
    "text": "The customer's exact words."
  }
]
```

- Never add a review the customer did not actually give. The file starts
  empty and the site honestly invites the first review.
- Optional env var `REVIEW_WEBHOOK_URL`: if set, pending reviews are also
  POSTed as JSON to that endpoint.

## Chat assistant

- A rule-based chat widget (`assets/chat-core.js` + `assets/chat.js`) is on
  every page. It answers only with real business facts (services, price on
  call/WhatsApp by distance, 50% advance, pan-India coverage, offices,
  documents, insurance on request), understands common Hinglish words
  (kitna, kutta, ghar shifting, car bhejni hai), collects service + pickup +
  delivery city, and hands off to WhatsApp with a prefilled summary.
- It is labelled as an automatic chat assistant, never as a human agent.

## Location selection & maps

- Every enquiry form's pickup/delivery fields support PAN-India location
  search: type a city, town, area or PIN code and pick a suggestion, tap
  **Select on map** to drop/drag a pin anywhere in India (the address is
  fetched automatically), or use **Use my current location**. The selected
  place detail is shown under the field with a **View on Google Maps** link,
  and the WhatsApp enquiry includes Google Maps links for pickup/drop when a
  location was picked. Free-typed city names still work without picking.
- Provider today is free and needs no key: OpenStreetMap Nominatim for
  search/reverse-geocode, Leaflet + OSM tiles for the picker map
  (lazy-loaded only when opened, `assets/location.js`). The contact page
  embeds a Google Map of the Kanpur office with a directions link.
- Google Places autocomplete is **not** connected: it needs a billed Google
  Maps API key, which the business does not have yet. For heavy traffic
  later, create a key, paste it into `assets/config.js`
  (`googlePlacesApiKey`) and swap `searchPlaces` in `assets/location.js`
  for the Places API. The Google Business Profile map listing comes with
  domain go-live (see checklist above).
