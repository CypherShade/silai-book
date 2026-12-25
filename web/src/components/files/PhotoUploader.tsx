// PhotoUploader [C]
//
// Client Component: the design photos of one piece, with "Add photo" and, while
// the order is still booked, "Delete".
//
//   <PhotoUploader orderId={12} itemId={30} pieceName="Kurta" photos={photos} orderStatus={order.status} />
//
// The file is checked here first (same Zod schema as the server), so a wrong
// file is refused before it is sent. After a change, refresh() re-runs
// the Server Component page, which passes the new photos in.

'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import PhotoThumb from '@/components/files/PhotoThumb';
import { api, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';
import { MAX_PHOTOS_PER_ITEM, PHOTO_TYPES, photoFileSchema } from '@/lib/validators/photo';
import type { ItemPhoto } from '@/lib/validators/karigar';

export interface PhotoUploaderProps {
  orderId: number;
  itemId: number;
  pieceName: string;
  photos: ItemPhoto[];
  orderStatus: string;
}

export default function PhotoUploader({ orderId, itemId, pieceName, photos, orderStatus }: PhotoUploaderProps) {
  const { refresh, refreshing } = useRefresh();
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const busy = sending || refreshing;
  const [error, setError] = useState<string | null>(null);

  const closed = orderStatus === 'delivered' || orderStatus === 'cancelled';
  const canAdd = !closed && photos.length < MAX_PHOTOS_PER_ITEM;
  const canDelete = orderStatus === 'booked';

  /** Runs one request, showing its error, then reloads the page's data. */
  async function run(request: () => Promise<unknown>) {
    setSending(true);
    setError(null);
    try {
      await request();
      refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // so choosing the same file again fires onChange
    if (!file) return;
    const checked = photoFileSchema.safeParse(file);
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? 'This file is not allowed');
      return;
    }
    const form = new FormData();
    form.set('photo', file);
    void run(() => api.post(`/orders/${orderId}/items/${itemId}/photos`, form));
  }

  return (
    <div>
      <div className="flex flex-wrap items-start gap-3">
        {photos.map((p, i) => (
          <div key={p.id} className="w-20 text-center">
            <PhotoThumb url={p.url} alt={`Design photo ${i + 1} for ${pieceName}`} />
            {canDelete && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => api.delete(`/photos/${p.id}`))}
                aria-label={`Delete design photo ${i + 1} for ${pieceName}`}
                className="mt-1 text-xs text-red-700 hover:underline disabled:opacity-60"
              >
                Delete
              </button>
            )}
          </div>
        ))}
        {photos.length === 0 && <p className="text-sm text-gray-600">No design photos.</p>}
      </div>
      {canAdd && (
        <div className="mt-2">
          <input
            ref={input}
            type="file"
            accept={PHOTO_TYPES.join(',')}
            className="hidden"
            aria-label={`Design photo for ${pieceName}`}
            onChange={onFile}
          />
          <Button size="sm" variant="secondary" loading={busy} onClick={() => input.current?.click()}>
            {!busy && <Icon name="camera" className="size-4" />}
            Add photo
          </Button>
          <span className="ml-2 text-xs text-gray-600">
            {photos.length} of {MAX_PHOTOS_PER_ITEM}, up to 3 MB each
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
