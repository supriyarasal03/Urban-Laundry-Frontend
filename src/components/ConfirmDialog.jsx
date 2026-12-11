import { useEffect } from "react";
import { X } from "lucide-react";

// Asks "are you sure?" before something is deleted. Cancel is focused first, so Enter never deletes by accident.
export default function ConfirmDialog({
  title,
  children,
  confirmLabel = "Delete",
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div className="modal-backdrop" onClick={busy ? undefined : onCancel}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h2 id="confirm-title">{title}</h2>
          </div>
          <button type="button" className="modal-close" onClick={onCancel}
                  disabled={busy} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="confirm-body">{children}</div>

        <div className="actions" style={{ marginTop: 18 }}>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
            {busy ? "Deleting..." : confirmLabel}
          </button>
          <button type="button" className="btn btn-ghost" autoFocus disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
