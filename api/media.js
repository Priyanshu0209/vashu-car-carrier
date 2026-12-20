// Gallery media embedded as base64 in parts (repo stays text-only for snapshot pushes).
import { PART1 } from "./media-data-1.js";
import { PART2 } from "./media-data-2.js";
import { PART3 } from "./media-data-3.js";
import { PART4 } from "./media-data-4.js";
import { PART5 } from "./media-data-5.js";
import { PART6 } from "./media-data-6.js";
import { PART7 } from "./media-data-7.js";
import { PART8 } from "./media-data-8.js";
const MEDIA = { ...PART1, ...PART2, ...PART3, ...PART4, ...PART5, ...PART6, ...PART7, ...PART8 };
export default function handler(req, res) {
  const name = (req.query && req.query.name) || "";
  const entry = MEDIA[name];
  if (!entry) { res.status(404).send("Not found"); return; }
  const buf = Buffer.from(entry[1], "base64");
  res.setHeader("Content-Type", entry[0]);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("Content-Length", buf.length);
  res.status(200).send(buf);
}
