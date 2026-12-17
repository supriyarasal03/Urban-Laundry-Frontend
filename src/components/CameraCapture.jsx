import { useEffect, useRef, useState } from "react";
import { Camera, Check, X } from "lucide-react";
import { MAX_PHOTOS, compressImage } from "./OrderImages.jsx";
import "./OrderImages.css";
import "./CameraCapture.css";

let nextKey = 1000;

// Full screen live camera. Every tap on the round button takes one photo.
function CameraModal({ photos, onShot, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stopped = false;

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then(async (stream) => {
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        setReady(true);
      })
      .catch((err) => {
        if (stopped) return;
        setError(
          err?.name === "NotAllowedError"
            ? "Camera permission is blocked. Allow the camera in the browser settings and try again."
            : "The camera could not be opened."
        );
      });

    return () => {
      stopped = true;
      streamRef.current?.getTracks().forEach((t) => t.stop()); // camera light off
    };
  }, []);

  const shoot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || saving) return;

    setSaving(true);
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        setSaving(false);
        if (!blob) return setError("The photo could not be taken. Please try again.");
        const file = new File([blob], "photo.jpg", { type: "image/jpeg" });
        const photo = { key: nextKey++, file, url: URL.createObjectURL(file) };
        const all = [...photosRef.current, photo];
        onShot(all);
        if (all.length >= MAX_PHOTOS) onClose(); // 3 photos done
      },
      "image/jpeg",
      0.8
    );
  };

  return (
    <div className="cam-backdrop" role="dialog" aria-modal="true">
      <div className="cam-box">
        <button type="button" className="cam-close" onClick={onClose} aria-label="Close camera">
          <X size={22} />
        </button>

        <video ref={videoRef} className="cam-video" playsInline muted autoPlay />
        {!ready && !error && <p className="cam-msg">Opening camera...</p>}
        {error && <p className="cam-msg cam-error">{error}</p>}

        <div className="cam-bar">
          <span className="cam-count">{photos.length}/{MAX_PHOTOS}</span>
          <button type="button" className="cam-shutter" onClick={shoot}
                  disabled={!ready || saving} aria-label="Take photo" />
          <button type="button" className="cam-done" onClick={onClose}>
            <Check size={16} /> Done
          </button>
        </div>
      </div>
    </div>
  );
}

// photos = [{ key, file, url }]. The parent keeps them and uploads them on save.
//   min        = least photos needed (0 = optional)
//   deleteText = the line that says when the photos are deleted
export default function CameraCapture({
  photos,
  onChange,
  disabled,
  min = 1,
  deleteText = "The photos are deleted when the items are received back.",
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  // A live camera needs https (or localhost). If it is not available, the phone's own camera app is used.
  const live = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  const remove = (photo) => {
    URL.revokeObjectURL(photo.url);
    onChange(photos.filter((p) => p.key !== photo.key));
    setError("");
  };

  const pickFromCameraApp = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    setWorking(true);
    setError("");
    try {
      const small = await compressImage(file);
      onChange([...photos, { key: nextKey++, file: small, url: URL.createObjectURL(small) }]);
    } catch {
      setError("This photo could not be read. Please try again.");
    } finally {
      setWorking(false);
    }
  };

  const countText = `(${photos.length}/${MAX_PHOTOS} taken)`;

  return (
    <div className="photo-picker">
      <div className="photo-grid">
        {photos.map((p) => (
          <div className="photo-tile" key={p.key}>
            <img src={p.url} alt="Taken photo" />
            <button type="button" className="photo-remove" onClick={() => remove(p)}
                    disabled={disabled} aria-label="Remove photo">
              <X size={14} />
            </button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS &&
          (live ? (
            <button type="button" className={`photo-add ${disabled ? "disabled" : ""}`}
                    disabled={disabled} onClick={() => setOpen(true)}>
              <Camera size={22} />
              <span>Take photo</span>
            </button>
          ) : (
            <label className={`photo-add ${disabled || working ? "disabled" : ""}`}>
              <Camera size={22} />
              <span>{working ? "Please wait..." : "Take photo"}</span>
              <input type="file" accept="image/*" capture="environment" hidden
                     disabled={disabled || working} onChange={pickFromCameraApp} />
            </label>
          ))}
      </div>

      <span className="photo-hint">
        {min > 0
          ? `Required: at least ${min} photo, up to ${MAX_PHOTOS} ${countText}.`
          : `Optional. Up to ${MAX_PHOTOS} photos ${countText}.`}{" "}
        {deleteText}
      </span>
      {error && <p className="photo-error" role="alert">{error}</p>}

      {open && <CameraModal photos={photos} onShot={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}