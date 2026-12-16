#!/usr/bin/env -S npx tsx
/**
 * _compile-priya-review.mts <topic-folder> e.g. india-spain
 * Compiles reference/priya/<topic>/clips.json (hook, A dos, A donts, B dos,
 * B donts) + Priya's shared outro + end card with a hard-cut splice, uploads a
 * phone-playable (h264 main 4.0 + aac) review copy under
 * boardroom-brief/ugc-test/compiled-review/, and prints the URL. Nothing in
 * the database or the production compiled folder is touched.
 */
import { readFileSync, existsSync } from "fs";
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
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
const { buildSplicedVideoUrl } = await import("../app/lib/social/ugc-video-generator");
const { getCreatorPersona } = await import("../app/lib/social/creator-personas");

const topic = process.argv[2];
const personaKey = process.argv[3] ?? "priya";
const endcardOverride = process.argv[4];
const manifestPath = resolve(ROOT, `reference/${personaKey}/${topic}/clips.json`);
if (!existsSync(manifestPath)) throw new Error("no manifest " + manifestPath);
const m = JSON.parse(readFileSync(manifestPath, "utf8"));
const persona = getCreatorPersona(personaKey);
const order = ["hook", "country_a_dos", "country_a_donts", "country_b_dos", "country_b_donts"];
const ids: string[] = order.map((l) => {
  const id = m.clips[l]?.cloudinaryPublicId;
  if (!id) throw new Error("missing clip " + l);
  return id;
});
ids.push(persona.outroCloudinaryPublicId!, endcardOverride ?? persona.endcardCloudinaryPublicId!);
console.log("clips:", ids.join("\n  "));
const url = buildSplicedVideoUrl(ids.map((publicId) => ({ publicId })));
const upload = await cloudinary.uploader.upload(url, {
  resource_type: "video",
  folder: "boardroom-brief/ugc-test/compiled-review",
  public_id: `${personaKey}-${topic}-REVIEW`,
  overwrite: true,
  transformation: [{ video_codec: "h264:main:4.0", audio_codec: "aac" }],
});
console.log("DURATION", upload.duration);
console.log("URL", upload.secure_url);
