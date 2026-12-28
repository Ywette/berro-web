"use client";

import { useRef, useState } from "react";
import { createExcursionMediaUpload } from "@/actions/excursions";
import { prepareExcursionPhoto } from "@/lib/excursions/prepare-photo";
import { EXCURSION_PHOTO_TYPES, EXCURSION_VIDEO_TYPES, isVideoMedia } from "@/lib/excursions/video";

export type ExcursionMediaLabels = {
  photos: string;
  photosHint: string;
  photoSize: string;
  upload: string;
  removePhoto: string;
  moveLeft: string;
  moveRight: string;
  slot: string;
  videoUploading: string;
  videoUploadFailed: string;
};

/** Any number of photos and videos; each file goes straight to storage when picked. */
export function ExcursionMediaManager({ media, onChange, onBusyChange, labels }: {
  media: string[];
  onChange: (update: (current: string[]) => string[]) => void;
  onBusyChange: (busy: boolean) => void;
  labels: ExcursionMediaLabels;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragged, setDragged] = useState<string | null>(null);

  async function upload(picked: File) {
    const file = picked.type.startsWith("image/") ? await prepareExcursionPhoto(picked) : picked;
    const target = await createExcursionMediaUpload(file.type, file.size);
    if ("error" in target) throw new Error(target.error);
    const response = await fetch(target.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
    if (!response.ok) throw new Error(labels.videoUploadFailed);
    onChange((current) => [...current, target.publicUrl]);
  }

  async function addFiles(files: File[]) {
    if (!files.length || busy) return;
    setError("");
    setBusy(true);
    onBusyChange(true);
    // One at a time keeps the picked order; a failed file does not stop the rest.
    for (const file of files) {
      try {
        await upload(file);
      } catch (caught) {
        setError(`${file.name}: ${caught instanceof Error ? caught.message : labels.videoUploadFailed}`);
      }
    }
    setBusy(false);
    onBusyChange(false);
  }

  function move(url: string, to: number) {
    onChange((current) => {
      const from = current.indexOf(url);
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-mist">{labels.photos}</p>
          <p className="mt-1 text-[11px] text-mist">{labels.photosHint}</p>
        </div>
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()}
          className="rounded-full border border-staff-control px-3 py-1.5 text-xs text-ivory hover:border-staff-focus disabled:opacity-60">
          {labels.upload}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={[...EXCURSION_PHOTO_TYPES, ...EXCURSION_VIDEO_TYPES].join(",")}
          className="sr-only"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            void addFiles(files);
          }}
        />
      </div>
      {busy && <p role="status" className="text-sm text-mist">{labels.videoUploading}</p>}
      {error && <p role="alert" className="text-sm text-staff-danger">{error}</p>}

      {media.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {media.map((url, index) => (
            <li key={url} draggable
              onDragStart={() => setDragged(url)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (dragged) move(dragged, index);
                setDragged(null);
              }}
              className="overflow-hidden rounded-xl border border-line bg-panel"
            >
              {isVideoMedia(url) ? (
                <video src={url} controls playsInline preload="metadata" className="aspect-[4/3] w-full object-cover" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- staff preview
                <img src={url} alt="" className="aspect-[4/3] w-full object-cover" />
              )}
              <div className="flex items-center justify-between gap-1 p-1.5 text-xs">
                <button type="button" aria-label={`${labels.moveLeft} · ${labels.slot} ${index + 1}`} disabled={index === 0}
                  onClick={() => move(url, index - 1)} className="px-2 py-1 text-mist disabled:opacity-30">←</button>
                <button type="button" onClick={() => onChange((current) => current.filter((item) => item !== url))}
                  className="px-2 py-1 text-staff-danger">{labels.removePhoto}</button>
                <button type="button" aria-label={`${labels.moveRight} · ${labels.slot} ${index + 1}`} disabled={index === media.length - 1}
                  onClick={() => move(url, index + 1)} className="px-2 py-1 text-mist disabled:opacity-30">→</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
