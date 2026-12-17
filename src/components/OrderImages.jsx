import { useEffect, useState } from "react";
import { Camera, X } from "lucide-react";
import api from "../api.js";
import "./OrderImages.css";

export const MAX_PHOTOS = 3;

let nextKey = 1;

// Shrinks a phone photo (often 3-8 MB) to a JPEG of about 1600 px, so the upload is fast
export function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(new File([blob], "photo.jpg", { type: "image/jpeg" }))
            : reject(new Error("compress")),
        "image/jpeg",
        0.8
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("read"));
    };
    img.src = url;
  });
}

// Frees the preview addresses of the chosen photos
export function releasePhotos(photos) {
  photos.forEach((p) => URL.revokeObjectURL(p.url));
}

// New Order form: choose up to 3 photos of the clothes.
// photos = [{ key, file, url }], the parent keeps them and uploads them after saving the order.
export function ImagePicker({ photos, onChange, disabled }) {
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  const pick = async (e) => {
    const chosen = Array.from(e.target.files || []);
    e.target.value = ""; // the same photo can be chosen again
    if (chosen.length === 0) return;

    setError("");
    const images = chosen.filter((f) => f.type.startsWith("image/"));
    const room = MAX_PHOTOS - photos.length;
    if (images.length < chosen.length) setError("Only photos can be added.");
    if (images.length > room) setError(`You can add only ${MAX_PHOTOS} photos.`);

    setWorking(true);
    try {
      const added = [];
      for (const f of images.slice(0, room)) {
        const file = await compressImage(f);
        added.push({ key: nextKey++, file, url: URL.createObjectURL(file) });
      }
      onChange([...photos, ...added]);
    } catch {
      setError("This photo could not be read. Please choose a JPG or PNG photo.");
    } finally {
      setWorking(false);
    }
  };

  const remove = (photo) => {
    URL.revokeObjectURL(photo.url);
    onChange(photos.filter((p) => p.key !== photo.key));
    setError("");
  };

  return (
    <div className="photo-picker">
      <div className="photo-grid">
        {photos.map((p) => (
          <div className="photo-tile" key={p.key}>
            <img src={p.url} alt="Selected clothes" />
            <button type="button" className="photo-remove" onClick={() => remove(p)}
                    disabled={disabled} aria-label="Remove photo">
              <X size={14} />
            </button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <label className={`photo-add ${disabled || working ? "disabled" : ""}`}>
            <Camera size={22} />
            <span>{working ? "Please wait..." : "Add photo"}</span>
            <input type="file" accept="image/*" multiple hidden
                   disabled={disabled || working} onChange={pick} />
          </label>
        )}
      </div>
      <span className="photo-hint">
        Optional. Up to {MAX_PHOTOS} photos ({photos.length}/{MAX_PHOTOS} added).
        The photos are deleted when the order is delivered.
      </span>
      {error && <p className="photo-error" role="alert">{error}</p>}
    </div>
  );
}

// Small photos in a row, tap one to see it big.
// By default they are the photos of an order (Orders page). For other photos
// (for example the Dry Clean vendor photos) pass basePath, the address without the photo id.
// The photos need the login token, so they are loaded with the api and shown from memory.
export function OrderPhotos({ orderId, imageIds, basePath }) {
  const base = basePath || `/api/admin/orders/${orderId}/images`;
  const [urls, setUrls] = useState({});
  const [open, setOpen] = useState(null);
  const idsKey = imageIds.join(",");

  useEffect(() => {
    let cancelled = false;
    const made = [];
    setUrls({});

    imageIds.forEach((id) => {
      api.get(`${base}/${id}`, { responseType: "blob" })
        .then(({ data }) => {
          const url = URL.createObjectURL(data);
          if (cancelled) {
            URL.revokeObjectURL(url);
            return;
          }
          made.push(url);
          setUrls((u) => ({ ...u, [id]: url }));
        })
        .catch(() => {});
    });

    return () => {
      cancelled = true;
      made.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [base, idsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (imageIds.length === 0) return null;

  return (
    <>
      <div className="photo-thumbs">
        {imageIds.map((id, i) =>
          urls[id] ? (
            <button type="button" key={id} className="photo-thumb"
                    onClick={() => setOpen(urls[id])} aria-label={`Open photo ${i + 1}`}>
              <img src={urls[id]} alt={`Clothes photo ${i + 1}`} />
            </button>
          ) : (
            <span key={id} className="photo-thumb photo-loading" />
          )
        )}
      </div>

      {open && (
        <div className="photo-lightbox" onClick={() => setOpen(null)} role="dialog" aria-modal="true">
          <button type="button" className="photo-lightbox-close" aria-label="Close photo">
            <X size={22} />
          </button>
          <img src={open} alt="Clothes" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}