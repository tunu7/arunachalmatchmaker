"use client";

import Link from "next/link";
import { useActionState, useTransition } from "react";
import { uploadPhotoAction, deletePhotoAction, setPrimaryPhotoAction } from "../actions";
import { Alert } from "@/components/ui";

export function PhotoManager({ photos, minPhotos, backHref }: { photos: { id: string; isPrimary: boolean }[]; minPhotos: number; backHref: string }) {
  const [state, action, uploading] = useActionState(uploadPhotoAction, {});
  const [busy, startTransition] = useTransition();
  const enough = photos.length >= minPhotos;

  return (
    <div className="space-y-6">
      <div className="text-sm text-stone-600">
        <p>Add {minPhotos}–6 recent photos of yourself. Your <strong>main photo</strong> must clearly show your face (no sunglasses, no group photos).</p>
        <p className="mt-1">Photos are private: only our team and people we introduce you to can see them.</p>
      </div>

      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
              {/* eslint-disable-next-line @next/next/no-img-element -- private photo served by an authorised route */}
              <img src={`/api/photos/${p.id}`} alt="Your photo" className="aspect-[4/5] w-full object-cover" />
              <div className="flex items-center justify-between gap-1 p-2 text-xs">
                {p.isPrimary ? (
                  <span className="rounded-full bg-gold-100 px-2 py-0.5 font-semibold text-gold-700">Main photo</span>
                ) : (
                  <button type="button" disabled={busy} onClick={() => startTransition(() => setPrimaryPhotoAction(p.id))} className="text-brand-700 underline">
                    Make main
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Delete this photo?")) startTransition(() => deletePhotoAction(p.id));
                  }}
                  className="text-red-700 underline"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {photos.length < 6 && (
        <form
          key={photos.length /* remount (clears the file input) after each upload */}
          action={action}
          className="rounded-xl border-2 border-dashed border-stone-300 p-5 text-center"
        >
          {state.message && (
            <div className="mb-3">
              <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>
            </div>
          )}
          <label className="block">
            <span className="sr-only">Choose photo</span>
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
              className="mx-auto block text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-700"
              onChange={(e) => e.currentTarget.form?.requestSubmit()}
              disabled={uploading}
            />
          </label>
          <p className="mt-2 text-xs text-stone-500">{uploading ? "Uploading…" : "JPG, PNG or WebP, up to 5 MB."}</p>
          {state.errors?.photo && <p className="mt-2 text-sm text-red-600">{state.errors.photo}</p>}
        </form>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-stone-100 pt-5">
        <Link href={backHref} className="btn btn-secondary">
          ← Back
        </Link>
        {enough ? (
          <Link href="/dashboard/profile/submit" className="btn btn-primary">
            Continue
          </Link>
        ) : (
          <span className="text-sm text-stone-500">
            {photos.length} of {minPhotos} photos added
          </span>
        )}
      </div>
    </div>
  );
}
