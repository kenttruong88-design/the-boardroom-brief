"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, ExternalLink } from "lucide-react";

interface ReviewVideo {
  publicId: string;
  name: string;
  folder: string;
  createdAt: string;
  duration: number | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  playUrl: string;
  originalUrl: string;
  posterUrl: string;
}

const REFRESH_MS = 20_000;
const NEW_WITHIN_MS = 30 * 60 * 1000;

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

function label(folder: string): string {
  if (folder.includes("compiled-review")) return "Review compile";
  if (folder.includes("ugc/compiled")) return "Approved compile";
  if (folder.includes("ugc-test")) return "Test render";
  return folder.replace("boardroom-brief/", "");
}

export default function UgcReviewPage() {
  const router = useRouter();
  const [videos, setVideos] = useState<ReviewVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "compile" | "clips">("all");
  const [updated, setUpdated] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/editorial/ugc/review-videos", { cache: "no-store" });
      const data = (await res.json()) as { videos?: ReviewVideo[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setVideos(data.videos ?? []);
      setError(null);
      setUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load videos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const shown = videos.filter((v) => {
    const isCompile = v.folder.includes("compiled");
    return filter === "all" || (filter === "compile" ? isCompile : !isCompile);
  });

  const mono = { fontFamily: "var(--font-jetbrains)", fontSize: "0.65rem", textTransform: "uppercase" as const, letterSpacing: "0.06em" };

  return (
    <div style={{ minHeight: "100vh", background: "var(--cream)" }}>
      <div className="container-editorial py-6">
        <button
          onClick={() => router.push("/editorial/ugc")}
          style={{ ...mono, background: "none", border: "none", cursor: "pointer", color: "var(--ink-m)", padding: 0, marginBottom: 8 }}
        >
          ← UGC videos
        </button>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h1 className="font-serif font-bold" style={{ fontSize: "1.5rem", color: "var(--navy)" }}>
            Video review
          </h1>
          <button
            onClick={load}
            className="flex items-center gap-2"
            style={{ ...mono, color: "var(--ink-m)", background: "none", border: "1px solid var(--border)", padding: "8px 12px", cursor: "pointer" }}
          >
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
        </div>
        <p style={{ ...mono, color: "var(--ink-m)", marginBottom: 12 }}>
          Newest first · auto-refreshes every 20 s{updated ? ` · updated ${updated.toLocaleTimeString()}` : ""}
        </p>

        <div className="flex gap-2 mb-4">
          {(["all", "compile", "clips"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                ...mono,
                padding: "8px 12px",
                cursor: "pointer",
                border: "1px solid var(--border)",
                background: filter === f ? "var(--navy)" : "var(--surface)",
                color: filter === f ? "#fff" : "var(--ink-m)",
              }}
            >
              {f === "all" ? "All" : f === "compile" ? "Compiled" : "Clips"}
            </button>
          ))}
        </div>

        {loading && (
          <p className="flex items-center gap-2" style={{ color: "var(--ink-m)" }}>
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </p>
        )}
        {error && <p style={{ color: "var(--red)" }}>{error}</p>}
        {!loading && !error && shown.length === 0 && (
          <p style={{ color: "var(--ink-m)" }}>No videos yet.</p>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
            gap: 16,
          }}
        >
          {shown.map((v) => {
            const isNew = Date.now() - new Date(v.createdAt).getTime() < NEW_WITHIN_MS;
            return (
              <div key={v.publicId} style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
                <video
                  src={v.playUrl}
                  poster={v.posterUrl}
                  controls
                  playsInline
                  preload="none"
                  style={{ width: "100%", aspectRatio: "9 / 16", background: "#000", display: "block" }}
                />
                <div style={{ padding: "10px 12px" }}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span style={{ ...mono, color: "var(--navy)", fontWeight: 600 }}>{label(v.folder)}</span>
                    {isNew && (
                      <span style={{ ...mono, color: "#16a34a", border: "1px solid #16a34a44", background: "#16a34a15", padding: "2px 6px" }}>
                        New
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: "0.8rem", color: "var(--ink)", wordBreak: "break-all", marginBottom: 4 }}>{v.name}</p>
                  <p style={{ ...mono, color: "var(--ink-m)" }}>
                    {ago(v.createdAt)}
                    {v.duration ? ` · ${v.duration.toFixed(1)} s` : ""}
                    {v.width && v.height ? ` · ${v.width}×${v.height}` : ""}
                  </p>
                  <a
                    href={v.originalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1"
                    style={{ ...mono, color: "var(--ink-m)", marginTop: 8, padding: "6px 0" }}
                  >
                    <ExternalLink className="w-3 h-3" /> Open original
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
