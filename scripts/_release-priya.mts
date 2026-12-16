#!/usr/bin/env -S npx tsx
/**
 * _release-priya.mts <topic> <public-id-slug>
 * Copies the approved review compile to the production compiled folder
 * (boardroom-brief/ugc/compiled/<slug>, h264 main 4.0 + aac) and prints the URL.
 */
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
for (const line of readFileSync(resolve(ROOT, ".env.local"), "utf8").split("\n")) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const eq = t.indexOf("=");
  if (eq < 1) continue;
  const k = t.slice(0, eq).trim();
  if (!process.env[k]) process.env[k] = t.slice(eq + 1).trim();
}
const { v2: cloudinary } = await import("cloudinary");
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
const [topic, slug] = [process.argv[2], process.argv[3]];
const src = cloudinary.url(`boardroom-brief/ugc-test/compiled-review/${process.argv[4] ?? "priya"}-${topic}-REVIEW`, { resource_type: "video", secure: true, format: "mp4" });
const up = await cloudinary.uploader.upload(src, {
  resource_type: "video",
  folder: "boardroom-brief/ugc/compiled",
  public_id: slug,
  overwrite: true,
  transformation: [{ video_codec: "h264:main:4.0", audio_codec: "aac" }],
});
console.log("DURATION", up.duration);
console.log("URL", up.secure_url);
