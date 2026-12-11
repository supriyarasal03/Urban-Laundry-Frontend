import { Fragment, useEffect, useMemo, useState } from "react";
import { Ban, Check, Pencil, Trash2 } from "lucide-react";
import api from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Notice from "../../components/Notice.jsx";
import { errorMessage } from "../../utils.js";

const EMPTY = {
  name: "",
  unitName: "piece",
  allowDecimal: false,
  priceEditable: false,
  hasSizes: false,
  allowCustomSize: false,
};

export default function Items() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [sizeInputs, setSizeInputs] = useState({});
  const [editingSize, setEditingSize] = useState(null); // { id, parentId, label }
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [toDelete, setToDelete] = useState(null); // item or size waiting for delete confirmation

  // Main items only. Sizes are rows with a parentId.
  const parents = useMemo(() => items.filter((i) => !i.parentId), [items]);

  const sizesByParent = useMemo(() => {
    const map = {};
    items
      .filter((i) => i.parentId)
      .forEach((s) => {
        if (!map[s.parentId]) map[s.parentId] = [];
        map[s.parentId].push(s);
      });
    return map;
  }, [items]);

  const load = async () => {
    try {
      const { data } = await api.get("/api/admin/items");
      setItems(data);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Runs an API call, reloads the list, shows a message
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

  const set = (key, value) =>
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "hasSizes" && !value) next.allowCustomSize = false;
      return next;
    });

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const successText = editingId
      ? "Item updated"
      : form.hasSizes
        ? "Item added. Now add its sizes in the table below."
        : "Item added. Now set its prices in the Prices page.";

    const ok = await run(
      () =>
        editingId
          ? api.put(`/api/admin/items/${editingId}`, form)
          : api.post("/api/admin/items", form),
      successText
    );
    if (ok) reset();
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      unitName: item.unitName,
      allowDecimal: item.allowDecimal,
      priceEditable: item.priceEditable,
      hasSizes: item.hasSizes,
      allowCustomSize: item.allowCustomSize,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggle = (item) =>
    run(() => api.patch(`/api/admin/items/${item.id}/active`, { active: !item.active }));

  // Permanent delete. The server refuses if the item was used in an order.
  const confirmDelete = async () => {
    const target = toDelete;
    const label = target.parentId ? target.sizeLabel : target.name;
    const ok = await run(() => api.delete(`/api/admin/items/${target.id}`), `"${label}" deleted`);
    if (ok && editingId === target.id) reset(); // its edit form may be open
    setToDelete(null);
    window.scrollTo({ top: 0, behavior: "smooth" }); // so the message is visible
  };

  // ---------- Sizes ----------

  const addSize = async (parent) => {
    const label = (sizeInputs[parent.id] || "").trim();
    if (!label) return;
    const ok = await run(
      () => api.post(`/api/admin/items/${parent.id}/sizes`, { label }),
      `Size added to ${parent.name}`
    );
    if (ok) setSizeInputs((s) => ({ ...s, [parent.id]: "" }));
  };

  const saveSizeName = async () => {
    const ok = await run(
      () =>
        api.put(`/api/admin/items/${editingSize.parentId}/sizes/${editingSize.id}`, {
          label: editingSize.label,
        }),
      "Size renamed"
    );
    if (ok) setEditingSize(null);
  };

  return (
    <>
      <div className="page-head">
        <h1>Items</h1>
        <p className="muted">
          Clothes and household things you accept, for example Shirt, Saree, Curtain, Blanket, Car Cover.
        </p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <form className="panel" onSubmit={submit}>
        <h2>{editingId ? "Edit item" : "Add an item"}</h2>
        <div className="form-row">
          <div className="field">
            <label htmlFor="item-name">Item name</label>
            <input id="item-name" type="text" value={form.name} maxLength={100}
                   onChange={(e) => set("name", e.target.value)} placeholder="e.g. Curtain" />
          </div>

          <div className="field">
            <label htmlFor="item-unit">Unit</label>
            <input id="item-unit" type="text" list="unit-list" value={form.unitName} maxLength={30}
                   onChange={(e) => set("unitName", e.target.value)} placeholder="piece, kg, pair" />
            <datalist id="unit-list">
              <option value="piece" /><option value="kg" /><option value="pair" />
            </datalist>
          </div>
        </div>

        <div className="form-row" style={{ marginTop: 10 }}>
          <label className="check">
            <input type="checkbox" checked={form.hasSizes}
                   onChange={(e) => set("hasSizes", e.target.checked)} />
            This item has sizes (for example 6 feet, 7.5 feet, 9 feet)
          </label>

          {form.hasSizes && (
            <label className="check">
              <input type="checkbox" checked={form.allowCustomSize}
                     onChange={(e) => set("allowCustomSize", e.target.checked)} />
              Staff can also enter a custom size and price at order time
            </label>
          )}

          <label className="check">
            <input type="checkbox" checked={form.allowDecimal}
                   onChange={(e) => set("allowDecimal", e.target.checked)} />
            Allow decimal quantity (e.g. 3.5 kg)
          </label>

          {!form.hasSizes && (
            <label className="check">
              <input type="checkbox" checked={form.priceEditable}
                     onChange={(e) => set("priceEditable", e.target.checked)} />
              Staff can change price while taking an order
            </label>
          )}
        </div>

        <div className="form-row" style={{ marginTop: 10 }}>
          <button className="btn btn-primary" disabled={busy || !form.name.trim() || !form.unitName.trim()}>
            {editingId ? "Save changes" : "Add item"}
          </button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="panel table-wrap cards-panel">
        <table className="table table-cards">
          <thead>
            <tr>
              <th>#</th><th>Name</th><th>Unit</th><th>Options</th><th>Services priced</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="7" className="empty">Loading...</td></tr>}
            {!loading && parents.length === 0 && (
              <tr><td colSpan="7" className="empty">No items yet. Add your first one above.</td></tr>
            )}

            {parents.map((item, i) => {
              const sizes = sizesByParent[item.id] || [];
              return (
                <Fragment key={item.id}>
                  <tr className={item.active ? "" : "inactive"}>
                    <td>{i + 1}</td>
                    <td className="item-name" data-label="Name">{item.name}</td>
                    <td data-label="Unit">{item.unitName}</td>
                    <td data-label="Options">
                      <div className="actions">
                        {item.hasSizes && <span className="badge badge-info">Has sizes</span>}
                        {item.allowCustomSize && <span className="badge badge-info">Custom size</span>}
                        {item.allowDecimal && <span className="badge badge-info">Decimal qty</span>}
                        {item.priceEditable && !item.allowCustomSize && (
                          <span className="badge badge-info">Editable price</span>
                        )}
                        {!item.hasSizes && !item.allowDecimal && !item.priceEditable && (
                          <span className="muted">-</span>
                        )}
                      </div>
                    </td>
                    <td data-label="Services priced">
                      {item.hasSizes && !item.allowCustomSize
                        ? <span className="muted">per size</span>
                        : item.prices.length}
                    </td>
                    <td data-label="Status">
                      <span className={`badge ${item.active ? "badge-on" : "badge-off"}`}>
                        {item.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="actions">
                        <button type="button" className="icon-btn icon-edit"
                                title="Edit item" aria-label="Edit item"
                                onClick={() => startEdit(item)}>
                          <Pencil size={16} />
                        </button>
                        <button type="button"
                                className={`icon-btn ${item.active ? "icon-danger" : "icon-ok"}`}
                                title={item.active ? "Deactivate item" : "Activate item"}
                                aria-label={item.active ? "Deactivate item" : "Activate item"}
                                disabled={busy} onClick={() => toggle(item)}>
                          {item.active ? <Ban size={16} /> : <Check size={16} />}
                        </button>
                        <button type="button" className="icon-btn icon-delete"
                                title="Delete item" aria-label="Delete item"
                                disabled={busy} onClick={() => setToDelete(item)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {sizes.map((size) => (
                    <tr key={size.id} className={`size-row ${size.active ? "" : "inactive"}`}>
                      <td></td>
                      <td className="size-name" data-label="Size">
                        {editingSize?.id === size.id ? (
                          <input
                            type="text" autoFocus maxLength={50}
                            className="size-input"
                            value={editingSize.label}
                            onChange={(e) => setEditingSize({ ...editingSize, label: e.target.value })}
                          />
                        ) : (
                          <>↳ {size.sizeLabel}</>
                        )}
                      </td>
                      <td data-label="Unit">{size.unitName}</td>
                      <td></td>
                      <td data-label="Services priced">{size.prices.length}</td>
                      <td data-label="Status">
                        <span className={`badge ${size.active ? "badge-on" : "badge-off"}`}>
                          {size.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="actions">
                          {editingSize?.id === size.id ? (
                            <>
                              <button className="btn btn-primary btn-sm"
                                      disabled={busy || !editingSize.label.trim()}
                                      onClick={saveSizeName}>Save</button>
                              <button className="btn btn-ghost btn-sm"
                                      onClick={() => setEditingSize(null)}>Cancel</button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="icon-btn icon-edit"
                                      title="Rename size" aria-label="Rename size"
                                      onClick={() => setEditingSize({
                                        id: size.id, parentId: item.id, label: size.sizeLabel,
                                      })}>
                                <Pencil size={16} />
                              </button>
                              <button type="button"
                                      className={`icon-btn ${size.active ? "icon-danger" : "icon-ok"}`}
                                      title={size.active ? "Deactivate size" : "Activate size"}
                                      aria-label={size.active ? "Deactivate size" : "Activate size"}
                                      disabled={busy} onClick={() => toggle(size)}>
                                {size.active ? <Ban size={16} /> : <Check size={16} />}
                              </button>
                              <button type="button" className="icon-btn icon-delete"
                                      title="Delete size" aria-label="Delete size"
                                      disabled={busy} onClick={() => setToDelete(size)}>
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {item.hasSizes && (
                    <tr className="size-add-row">
                      <td></td>
                      <td colSpan="6">
                        <div className="size-add">
                          <input
                            type="text" maxLength={50}
                            placeholder={`Add a size for ${item.name}, e.g. 7.5 feet`}
                            value={sizeInputs[item.id] || ""}
                            onChange={(e) => setSizeInputs((s) => ({ ...s, [item.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") addSize(item); }}
                          />
                          <button className="btn btn-primary btn-sm"
                                  disabled={busy || !(sizeInputs[item.id] || "").trim()}
                                  onClick={() => addSize(item)}>
                            Add size
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {toDelete && (
        <ConfirmDialog
          title={toDelete.parentId ? "Delete this size?" : "Delete this item?"}
          confirmLabel={toDelete.parentId ? "Delete size" : "Delete item"}
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        >
          <p>
            <strong>{toDelete.parentId ? toDelete.sizeLabel : toDelete.name}</strong>
            {toDelete.parentId && ` (size of ${items.find((i) => i.id === toDelete.parentId)?.name})`}
          </p>
          <p>Its prices will be removed permanently. This cannot be undone.</p>
          {(sizesByParent[toDelete.id] || []).length > 0 && (
            <p className="confirm-warn">
              This item has {sizesByParent[toDelete.id].length} size(s). They will be deleted too.
            </p>
          )}
          <p className="muted">
            An item that was used in an order cannot be deleted. To fix a spelling mistake use Edit,
            or Deactivate it.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}