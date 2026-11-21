import { useState, useEffect } from 'react';
import type { Space } from './useSpace';
import { OUR as T } from './ourCopy';
import { prepareAlbumImage } from './lib/images';
async function smallPhoto(file: File) {
  const original = await prepareAlbumImage(file);
  if (original.length <= 200000) return original;
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = original;
  });
  for (const width of [900, 650, 450]) {
    const scale = Math.min(1, width / Math.max(image.width, image.height)),
      canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas
      .getContext('2d')!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.65);
    if (data.length <= 200000) return data;
  }
  throw Error(T.photoError);
}
export function SharedAlbum({ space }: { space: Space }) {
  const s = space.state!,
    [adding, setAdding] = useState(false),
    [file, setFile] = useState<File | null>(null),
    [caption, setCaption] = useState(''),
    [date, setDate] = useState(s.day),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [open, setOpen] = useState<string | null>(null);
  const photos = s.photos ?? [];
  return (
    <>
      <button
        className="text-button"
        disabled={!space.online || photos.length >= 30}
        onClick={() => setAdding(!adding)}
      >
        {T.addPhoto}
      </button>
      <p className="hint">{T.photoHint}</p>
      {adding && (
        <form
          className="simple-card settings-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!file) return;
            setLoading(true);
            setError('');
            try {
              const image = await smallPhoto(file);
              if (await space.act('photos', { image, caption, date })) {
                setAdding(false);
                setFile(null);
                setCaption('');
              }
            } catch {
              setError(T.photoError);
            } finally {
              setLoading(false);
            }
          }}
        >
          <label>
            {T.photo}
            <input
              type="file"
              accept="image/*"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            {T.caption}
            <input
              maxLength={120}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>
          <label>
            {T.date}
            <input
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={loading || space.busy || !space.online}
          >
            {loading ? T.uploading : T.addPhoto}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setAdding(false)}
          >
            {T.cancel}
          </button>
          {error && (
            <p role="alert" className="hint">
              {error}
            </p>
          )}
        </form>
      )}
      {!photos.length && <p className="hint">{T.emptyPhotos}</p>}
      <div className="shared-album">
        {photos.map((photo) => (
          <figure key={photo.id}>
            <button
              className="photo-open"
              aria-label={photo.caption || T.photo}
              onClick={() => setOpen(photo.id)}
            >
              <PhotoImage
                id={photo.id}
                space={space}
                alt={photo.caption || T.photo}
              />
            </button>
            <figcaption>
              {photo.caption}
              <small>{photo.date}</small>
            </figcaption>
            <button
              className="text-button subtle"
              disabled={space.busy || !space.online}
              onClick={() => {
                if (window.confirm(T.removePhoto))
                  void space.act('photo-delete', { id: photo.id });
              }}
            >
              {T.remove}
            </button>
          </figure>
        ))}
      </div>
      {open && (
        <div className="modal-backdrop">
          <section
            className="modal photo-modal"
            role="dialog"
            aria-modal="true"
            aria-label={T.photo}
          >
            <PhotoImage
              id={open}
              space={space}
              alt={photos.find((p) => p.id === open)?.caption || T.photo}
            />
            <p>{photos.find((p) => p.id === open)?.caption}</p>
            <button className="primary" autoFocus onClick={() => setOpen(null)}>
              {T.close}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
function PhotoImage({
  id,
  space,
  alt,
}: {
  id: string;
  space: Space;
  alt: string;
}) {
  const [image, setImage] = useState(''),
    [error, setError] = useState(false);
  async function load() {
    try {
      setError(false);
      const result = await space.loadPhoto(id);
      setImage(result.image);
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    let live = true;
    void space
      .loadPhoto(id)
      .then((result) => {
        if (live) setImage(result.image);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [id, space.token, space.demo]);
  return image ? (
    <img src={image} alt={alt} />
  ) : (
    <span className="photo-placeholder">
      {error ? (
        <span
          onClick={(e) => {
            e.stopPropagation();
            void load();
          }}
        >
          {T.retry}
        </span>
      ) : (
        '…'
      )}
    </span>
  );
}
