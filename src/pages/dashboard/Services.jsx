import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import api from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Notice from "../../components/Notice.jsx";
import { errorMessage } from "../../utils.js";

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [outsourced, setOutsourced] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [toDelete, setToDelete] = useState(null); // service waiting for delete confirmation

  const load = async () => {
    try {
      const { data } = await api.get("/api/admin/services");
      setServices(data);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const run = async (action, successText) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await load();
      if (successText) setNotice({ type: "success", text: successText });
      return true;
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await run(() => api.post("/api/admin/services", { name, outsourced }), "Service added");
    if (ok) {
      setName("");
      setOutsourced(false);
    }
  };

  const saveEdit = async (s) => {
    const ok = await run(
      () => api.put(`/api/admin/services/${s.id}`, { name: editName, outsourced: s.outsourced }),
      "Service updated"
    );
    if (ok) setEditingId(null);
  };

  const toggleOutsourced = (s) =>
    run(
      () => api.put(`/api/admin/services/${s.id}`, { name: s.name, outsourced: !s.outsourced }),
      s.outsourced
        ? `"${s.name}" is now done in your shop`
        : `"${s.name}" is now sent to a vendor. Its items appear in the Dry Clean page.`
    );

  const toggle = (s) =>
    run(() => api.patch(`/api/admin/services/${s.id}/active`, { active: !s.active }),
      s.active ? "Service deactivated" : "Service activated");

  const confirmDelete = async () => {
    const target = toDelete;
    await run(
      () => api.delete(`/api/admin/services/${target.id}`),
      `Service "${target.name}" deleted`
    );
    setToDelete(null);
  };

  return (
    <>
      <div className="page-head">
        <h1>Services</h1>
        <p className="muted">For example Ironing, Wash, Dry Clean, Wash + Iron.</p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <form className="panel" onSubmit={add}>
        <h2>Add a service</h2>
        <div className="form-row">
          <div className="field">
            <label htmlFor="svc-name">Service name</label>
            <input id="svc-name" type="text" value={name} maxLength={100}
                   onChange={(e) => setName(e.target.value)} placeholder="e.g. Dry Clean" />
          </div>

          <label className="check">
            <input type="checkbox" checked={outsourced}
                   onChange={(e) => setOutsourced(e.target.checked)} />
            Outsourced: sent to a vendor (shown in the Dry Clean page)
          </label>

          <button className="btn btn-primary" disabled={busy || !name.trim()}>Add service</button>
        </div>
      </form>

      <div className="panel table-wrap cards-panel">
        <table className="table table-cards">
          <thead>
            <tr><th>#</th><th>Name</th><th>Outsourced</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="5" className="empty">Loading...</td></tr>}
            {!loading && services.length === 0 && (
              <tr><td colSpan="5" className="empty">No services yet. Add your first one above.</td></tr>
            )}
            {services.map((s, i) => (
              <tr key={s.id} className={s.active ? "" : "inactive"}>
                <td>{i + 1}</td>
                <td data-label="Name">
                  {editingId === s.id ? (
                    <input type="text" value={editName} maxLength={100} autoFocus
                           onChange={(e) => setEditName(e.target.value)}
                           style={{ padding: "6px 9px", border: "1px solid #cbd5e1", borderRadius: 8 }} />
                  ) : (
                    s.name
                  )}
                </td>
                <td data-label="Outsourced">
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                    <input type="checkbox" checked={s.outsourced} disabled={busy}
                           style={{ width: 18, height: 18, accentColor: "var(--d-brand)" }}
                           onChange={() => toggleOutsourced(s)} />
                    {s.outsourced ? "Yes, vendor" : "No"}
                  </label>
                </td>
                <td data-label="Status">
                  <span className={`badge ${s.active ? "badge-on" : "badge-off"}`}>
                    {s.active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td data-label="Actions">
                  <div className="actions">
                    {editingId === s.id ? (
                      <>
                        <button className="btn btn-primary btn-sm" disabled={busy || !editName.trim()}
                                onClick={() => saveEdit(s)}>Save</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <button className="btn btn-ghost btn-sm"
                                onClick={() => { setEditingId(s.id); setEditName(s.name); }}>Rename</button>
                        <button className={`btn btn-sm ${s.active ? "btn-danger" : "btn-ghost"}`}
                                disabled={busy} onClick={() => toggle(s)}>
                          {s.active ? "Deactivate" : "Activate"}
                        </button>
                        <button className="btn btn-sm btn-danger" disabled={busy}
                                onClick={() => setToDelete(s)}>
                          <Trash2 size={14} /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {toDelete && (
        <ConfirmDialog
          title="Delete this service?"
          confirmLabel="Delete service"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        >
          <p><strong>{toDelete.name}</strong></p>
          <p>
            Its prices will be removed from every item. Old orders are not changed: they keep
            their bills and show this service name as before.
          </p>
          <p>This cannot be undone. To only hide it, use Deactivate instead.</p>
        </ConfirmDialog>
      )}
    </>
  );
}