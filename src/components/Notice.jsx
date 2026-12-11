export default function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className={`notice notice-${notice.type}`} role="status">
      <span>{notice.text}</span>
      <button onClick={onClose} aria-label="Dismiss">×</button>
    </div>
  );
}