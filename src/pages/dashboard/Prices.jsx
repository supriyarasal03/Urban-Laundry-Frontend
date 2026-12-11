import { Fragment, useEffect, useMemo, useState } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import api from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Notice from "../../components/Notice.jsx";
import { errorMessage } from "../../utils.js";

// One draft cell per active service: { enabled, price (string), starting }
const buildDraft = (item, services) => {
  const draft = {};
  services.forEach((s) => {
    const p = item.prices.find((x) => x.serviceId === s.id);
    draft[s.id] = {
      enabled: !!p,
      price: p && p.price != null ? String(p.price) : "",
      starting: p ? p.startingPrice : false,
    };
  });
  return draft;
};

export default function Prices() {
  const [services, setServices] = useState([]);
  const [items, setItems] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [showInactive, setShowInactive] = useState(false);
  const [notice, setNotice] = useState(null);
  const [renaming, setRenaming] = useState(null); // { item, value } while the rename dialog is open
  const [toDelete, setToDelete] = useState(null); // item or size waiting for delete confirmation
  const [busy, setBusy] = useState(false);

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const colCount = activeServices.length + 2;

  useEffect(() => {
    Promise.all([api.get("/api/admin/services"), api.get("/api/admin/items")])
      .then(([s, i]) => {
        const active = s.data.filter((x) => x.active);
        setServices(s.data);
        setItems(i.data);
        const d = {};
        i.data.forEach((item) => { d[item.id] = buildDraft(item, active); });
        setDrafts(d);
      })
      .catch((err) => setNotice({ type: "error", text: errorMessage(err) }))
      .finally(() => setLoading(false));
  }, []);

  const updateCell = (itemId, serviceId, patch) =>
    setDrafts((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], [serviceId]: { ...prev[itemId][serviceId], ...patch } },
    }));

  const isDirty = (item) =>
    JSON.stringify(drafts[item.id]) !== JSON.stringify(buildDraft(item, activeServices));

  // "item" here is the thing whose prices are edited: a normal item, a size row, or a custom-size row
  const save = async (item, label) => {
    const draft = drafts[item.id];
    const activeIds = new Set(activeServices.map((s) => s.id));
    const prices = [];

    // Keep prices of inactive services (not shown in the grid, but must not be lost)
    item.prices
      .filter((p) => !activeIds.has(p.serviceId))
      .forEach((p) =>
        prices.push({ serviceId: p.serviceId, price: p.price, startingPrice: p.startingPrice })
      );

    for (const s of activeServices) {
      const cell = draft[s.id];
      if (!cell.enabled) continue;

      const text = cell.price.trim();
      if (text === "") {
        if (!item.priceEditable) {
          setNotice({ type: "error", text: `Enter a price for "${s.name}" on "${label}", or untick it.` });
          return;
        }
        prices.push({ serviceId: s.id, price: null, startingPrice: false });
      } else {
        const value = Number(text);
        if (!(value > 0)) {
          setNotice({ type: "error", text: `Price for "${s.name}" on "${label}" must be greater than 0.` });
          return;
        }
        prices.push({ serviceId: s.id, price: value, startingPrice: cell.starting });
      }
    }

    setSavingId(item.id);
    setNotice(null);
    try {
      const { data } = await api.put(`/api/admin/items/${item.id}/prices`, { prices });
      setItems((prev) => prev.map((i) => (i.id === data.id ? data : i)));
      setDrafts((prev) => ({ ...prev, [data.id]: buildDraft(data, activeServices) }));
      setNotice({ type: "success", text: `Prices saved for "${label}"` });
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setSavingId(null);
    }
  };

  // ---------- Fix the name of an item or size, or delete it ----------

  const labelOf = (item) => (item.parentId ? item.sizeLabel : item.name);

  const openRename = (item) => {
    setNotice(null);
    setRenaming({ item, value: labelOf(item) });
  };

  const saveRename = async () => {
    const { item, value } = renaming;
    const text = value.trim();
    if (!text) return;
    setBusy(true);
    setNotice(null);
    try {
      const { data } = item.parentId
        ? await api.put(`/api/admin/items/${item.parentId}/sizes/${item.id}`, { label: text })
        : await api.put(`/api/admin/items/${item.id}`, {
            name: text,
            unitName: item.unitName,
            allowDecimal: item.allowDecimal,
            priceEditable: item.priceEditable,
            hasSizes: item.hasSizes,
            allowCustomSize: item.allowCustomSize,
          });

      // Only names change, so price changes that are not saved yet stay in the table
      setItems((prev) =>
        prev.map((i) => {
          if (i.id === data.id) return { ...i, name: data.name, sizeLabel: data.sizeLabel };
          // renaming a main item also renames its sizes (for example "Curtain - 7")
          if (!item.parentId && i.parentId === item.id) return { ...i, name: `${data.name} - ${i.sizeLabel}` };
          return i;
        })
      );
      setNotice({ type: "success", text: `Name changed to "${text}"` });
      setRenaming(null);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    const target = toDelete;
    setBusy(true);
    setNotice(null);
    try {
      await api.delete(`/api/admin/items/${target.id}`);
      const gone = new Set([target.id, ...items.filter((i) => i.parentId === target.id).map((i) => i.id)]);
      setItems((prev) => prev.filter((i) => !gone.has(i.id)));
      setDrafts((prev) => {
        const next = { ...prev };
        gone.forEach((id) => delete next[id]);
        return next;
      });
      setNotice({ type: "success", text: `"${labelOf(target)}" deleted` });
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setToDelete(null);
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" }); // so the message is visible
    }
  };

  // The two small buttons shown next to a name
  const rowTools = (item) => (
    <span className="row-tools">
      <button type="button" className="icon-btn icon-edit icon-sm"
              title={item.parentId ? "Rename size" : "Edit name"}
              aria-label={item.parentId ? "Rename size" : "Edit name"}
              onClick={() => openRename(item)}>
        <Pencil size={14} />
      </button>
      <button type="button" className="icon-btn icon-delete icon-sm"
              title={item.parentId ? "Delete size" : "Delete item"}
              aria-label={item.parentId ? "Delete size" : "Delete item"}
              onClick={() => setToDelete(item)}>
        <Trash2 size={14} />
      </button>
    </span>
  );

  const parents = items.filter((i) => !i.parentId && (showInactive || i.active));
  const sizesOf = (parentId) =>
    items.filter((i) => i.parentId === parentId && (showInactive || i.active));

  // One editable price row
  const renderRow = (item, label, meta, extraClass, manage = true) => {
    const draft = drafts[item.id];
    if (!draft) return null;
    const dirty = isDirty(item);

    return (
      <tr key={item.id} className={`${extraClass} ${item.active ? "" : "inactive"}`}>
        <td className="item-name">
          <div className="name-row">
            <div>
              {label}
              {meta && <span className="item-meta">{meta}</span>}
            </div>
            {manage && rowTools(item)}
          </div>
        </td>

        {activeServices.map((s) => {
          const cell = draft[s.id];
          return (
            <td key={s.id}>
              <div className={`pcell ${cell.enabled ? "" : "off"}`}>
                <input
                  type="checkbox"
                  checked={cell.enabled}
                  aria-label={`${label} offers ${s.name}`}
                  onChange={(e) => updateCell(item.id, s.id, { enabled: e.target.checked })}
                />
                <input
                  type="number" min="0" step="0.01"
                  disabled={!cell.enabled}
                  value={cell.price}
                  placeholder={item.priceEditable ? "at order" : "price"}
                  onChange={(e) => updateCell(item.id, s.id, { price: e.target.value })}
                />
                <label className="pfrom">
                  <input
                    type="checkbox"
                    disabled={!cell.enabled || cell.price.trim() === ""}
                    checked={cell.starting}
                    onChange={(e) => updateCell(item.id, s.id, { starting: e.target.checked })}
                  />
                  from
                </label>
              </div>
            </td>
          );
        })}

        <td style={{ whiteSpace: "nowrap" }}>
          {dirty && <span className="dirty-dot">● unsaved</span>}
          <button className="btn btn-primary btn-sm"
                  disabled={!dirty || savingId === item.id}
                  onClick={() => save(item, label)}>
            {savingId === item.id ? "Saving..." : "Save"}
          </button>
        </td>
      </tr>
    );
  };

  return (
    <>
      <div className="page-head">
        <h1>Prices</h1>
        <p className="muted">
          Tick a service to offer it and enter its price. Unticked means the service is not available.
          Items with sizes have a separate price row for every size.
        </p>
      </div>

      {!renaming && <Notice notice={notice} onClose={() => setNotice(null)} />}

      <label className="check" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
        Show inactive items
      </label>

      <div className="panel table-wrap">
        <table className="table price-table">
          <thead>
            <tr>
              <th>Item</th>
              {activeServices.map((s) => <th key={s.id}>{s.name}</th>)}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={colCount} className="empty">Loading...</td></tr>}

            {!loading && activeServices.length === 0 && (
              <tr><td colSpan={colCount} className="empty">Add at least one active service first.</td></tr>
            )}

            {!loading && activeServices.length > 0 && parents.length === 0 && (
              <tr><td colSpan={colCount} className="empty">No items yet. Add items first.</td></tr>
            )}

            {activeServices.length > 0 && parents.map((parent) => {
              if (!parent.hasSizes) {
                return renderRow(
                  parent,
                  parent.name,
                  `per ${parent.unitName}${parent.priceEditable ? " · editable at order" : ""}`,
                  ""
                );
              }

              const sizes = sizesOf(parent.id);
              return (
                <Fragment key={parent.id}>
                  <tr className="group-row">
                    <td colSpan={colCount}>
                      <strong>{parent.name}</strong>
                      <span className="item-meta-inline">per {parent.unitName} · price by size</span>
                      {rowTools(parent)}
                    </td>
                  </tr>

                  {sizes.length === 0 && (
                    <tr>
                      <td colSpan={colCount} className="empty">
                        No sizes yet. Add sizes in the Items page.
                      </td>
                    </tr>
                  )}

                  {sizes.map((s) => renderRow(s, s.sizeLabel, null, "size-row"))}

                  {parent.allowCustomSize &&
                    renderRow(parent, "Custom size", "price entered at order", "size-row", false)}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {renaming && (
        <div className="modal-backdrop" onClick={() => { if (!busy) setRenaming(null); }}>
          <form className="modal" role="dialog" aria-modal="true"
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => { e.preventDefault(); saveRename(); }}>
            <div className="modal-head">
              <div>
                <h2>{renaming.item.parentId ? "Rename size" : "Edit item name"}</h2>
                <p className="muted">Old orders keep the name they were saved with.</p>
              </div>
              <button type="button" className="modal-close" aria-label="Close"
                      onClick={() => setRenaming(null)}>
                <X size={20} />
              </button>
            </div>

            <Notice notice={notice} onClose={() => setNotice(null)} />

            <div className="field">
              <label htmlFor="rename-input">{renaming.item.parentId ? "Size" : "Item name"}</label>
              <input id="rename-input" type="text" autoFocus
                     maxLength={renaming.item.parentId ? 50 : 100}
                     value={renaming.value}
                     onChange={(e) => setRenaming({ ...renaming, value: e.target.value })} />
            </div>

            <div className="actions" style={{ marginTop: 18 }}>
              <button className="btn btn-primary" disabled={busy || !renaming.value.trim()}>
                {busy ? "Saving..." : "Save"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setRenaming(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {toDelete && (
        <ConfirmDialog
          title={toDelete.parentId ? "Delete this size?" : "Delete this item?"}
          confirmLabel={toDelete.parentId ? "Delete size" : "Delete item"}
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        >
          <p><strong>{labelOf(toDelete)}</strong></p>
          <p>Its prices will be removed permanently. This cannot be undone.</p>
          {items.filter((i) => i.parentId === toDelete.id).length > 0 && (
            <p className="confirm-warn">
              This item has {items.filter((i) => i.parentId === toDelete.id).length} size(s).
              They will be deleted too.
            </p>
          )}
          <p className="muted">
            An item that was used in an order cannot be deleted. Use the pencil to fix the name,
            or Deactivate it in the Items page.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}