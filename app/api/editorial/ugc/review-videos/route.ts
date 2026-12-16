import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { requireAuth } from "../../_helpers";

export const maxDuration = 30;
export const dynamic = "force-dynamic";

// GET /api/editorial/ugc/review-videos
// Lists the newest videos in the UGC folders on Cloudinary so they can be
// reviewed on a phone as soon as they are uploaded (no database row needed).
// Test renders and review compiles live under boardroom-brief/ugc-test/,
// approved compiled videos under boardroom-brief/ugc/.
export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  try {
    const result = await cloudinary.search
      .expression(
        'resource_type:video AND (folder:boardroom-brief/ugc-test* OR folder:boardroom-brief/ugc*)'
      )
      .sort_by("created_at", "desc")
      .max_results(60)
      .execute();

    const videos = (result.resources as Array<Record<string, unknown>>).map((r) => {
      const publicId = String(r.public_id);
      // Phones refuse some Hedra/Seedance encodes (H.264 level 6.2), so the
      // player gets a main-profile level 4.0 re-encode; the original stays
      // available through `originalUrl`.
      const playUrl = cloudinary.url(publicId, {
        resource_type: "video",
        secure: true,
        format: "mp4",
        transformation: [{ video_codec: "h264:main:4.0", audio_codec: "aac" }],
      });
      return {
        publicId,
        name: publicId.split("/").pop() ?? publicId,
        folder: String(r.asset_folder ?? r.folder ?? publicId.split("/").slice(0, -1).join("/")),
        createdAt: String(r.created_at),
        duration: typeof r.duration === "number" ? r.duration : null,
        width: typeof r.width === "number" ? r.width : null,
        height: typeof r.height === "number" ? r.height : null,
        bytes: typeof r.bytes === "number" ? r.bytes : null,
        playUrl,
        originalUrl: String(r.secure_url),
        posterUrl: cloudinary.url(publicId, {
          resource_type: "video",
          secure: true,
          format: "jpg",
          transformation: [{ start_offset: "1", width: 480, crop: "limit" }],
        }),
      };
    });

    return NextResponse.json({ videos });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cloudinary search failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
