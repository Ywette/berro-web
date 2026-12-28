export const EXCURSION_PHOTOS_MEDIA_BUCKET = "excursion-photos";
export const EXCURSION_VIDEOS_BUCKET = "excursion-videos";
/** Supabase's default per-file limit on the free plan. */
export const EXCURSION_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const EXCURSION_VIDEO_TYPES = ["video/mp4", "video/webm"];
export const EXCURSION_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** The excursion media list mixes photos and videos; the extension tells them apart. */
export function isVideoMedia(url: string) {
  return /\.(mp4|webm)(\?|$)/i.test(url);
}

function isInBucket(url: string, bucket: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  return Boolean(base && url.startsWith(`${base}/storage/v1/object/public/${bucket}/`));
}

/** True for a video that staff uploaded to our own storage. */
export function isUploadedVideoUrl(url: string | null | undefined): url is string {
  return Boolean(url && isInBucket(url, EXCURSION_VIDEOS_BUCKET));
}

export function isUploadedMediaUrl(url: string) {
  return isInBucket(url, EXCURSION_PHOTOS_MEDIA_BUCKET) || isUploadedVideoUrl(url);
}

/** Photos and videos in staff order, including a video saved before they shared one list. */
export function excursionMedia(excursion: { images: string[]; videoUrl?: string | null }) {
  const extra = isUploadedVideoUrl(excursion.videoUrl) ? [excursion.videoUrl] : [];
  return [...new Set([...excursion.images, ...extra].filter(Boolean))];
}
