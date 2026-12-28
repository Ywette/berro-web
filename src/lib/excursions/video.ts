export const EXCURSION_VIDEOS_BUCKET = "excursion-videos";
/** Supabase's default per-file limit on the free plan. */
export const EXCURSION_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const EXCURSION_VIDEO_TYPES = ["video/mp4", "video/webm"];

/** True for a video that staff uploaded to our own storage. */
export function isUploadedVideoUrl(url: string | null | undefined): url is string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  return Boolean(base && url?.startsWith(`${base}/storage/v1/object/public/${EXCURSION_VIDEOS_BUCKET}/`));
}
