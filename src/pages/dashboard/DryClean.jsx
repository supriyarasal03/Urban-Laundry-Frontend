import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, MessageCircle, Plus, Search, X } from "lucide-react";
import api from "../../api.js";
import Notice from "../../components/Notice.jsx";
import { errorMessage } from "../../utils.js";
import "./Orders.css"; // search box, pager and dialog styles
import "./DryClean.css";

const GROUPS = [
  { key: "NO_VENDOR", label: "No vendor yet", countKey: "noVendor" },
  { key: "WITH_VENDOR", label: "With vendor", countKey: "withVendor" },
  { key: "RECEIVED", label: "Received back", countKey: "received" },
];

const PAGE_SIZES = [10, 25, 50];

const formatDateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

// 2026-12-13 -> 13-12-2026
const showDate = (iso) => (iso ? iso.split("-").reverse().join("-") : "-");

const qtyText = (l) => `${Number(l.quantity)} ${l.unitName}`;

// Page buttons: first, last and the pages around the current one, with "..." in the gaps
function pageList(current, total) {
  const wanted = new Set([0, total - 1, current - 1, current, current + 1]);
  const nums = [...wanted].filter((n) => n >= 0 && n < total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push(`gap-${n}`);
    out.push(n);
  });
  return out;
}

export default function DryClean() {
  const [group, setGroup] = useState("NO_VENDOR");
  const [lines, setLines] = useState([]);
  const [counts, setCounts] = useState({ noVendor: 0, withVendor: 0, received: 0 });
  const [page, setPage] = useState(0); // starts from 0
  const [size, setSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(""); // what the user is typing
  const [query, setQuery] = useState("");   // the search that is sent to the server

  const [selected, setSelected] = useState([]); // ids of the ticked lines
  const [vendors, setVendors] = useState([]);
  const [vendorId, setVendorId] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [reload, setReload] = useState(0);

  const [vendorForm, setVendorForm] = useState(null);   // { name, mobile } while the dialog is open
  const [vendorError, setVendorError] = useState(null);
  const [sent, setSent] = useState(null);                // message dialog after an action

  const activeVendors = useMemo(() => vendors.filter((v) => v.active), [vendors]);

  useEffect(() => {
    api.get("/api/admin/vendors")
      .then(({ data }) => setVendors(data))
      .catch((err) => setNotice({ type: "error", text: errorMessage(err) }));
  }, []);

  // Search automatically a moment after the user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(0);
      setSelected([]);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const params = { group, page, size };
    if (query) params.q = query;

    api.get("/api/admin/dry-clean", { params })
      .then(({ data }) => {
        if (cancelled) return;
        // The page no longer exists (for example after an action): go to the last one
        if (data.totalPages > 0 && page >= data.totalPages) {
          setPage(data.totalPages - 1);
          return;
        }
        setLines(data.content);
        setTotalPages(data.totalPages);
        setTotalElements(data.totalElements);
      })
      .catch((err) => {
        if (!cancelled) setNotice({ type: "error", text: errorMessage(err) });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    api.get("/api/admin/dry-clean/counts")
      .then(({ data }) => {
        if (!cancelled) setCounts(data);
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [group, page, size, query, reload]);

  // ---------- Navigation ----------

  const changeGroup = (key) => {
    if (key === group) return;
    setGroup(key);
    setPage(0);
    setSelected([]);
    setNotice(null);
  };

  const goTo = (n) => {
    setPage(n);
    setSelected([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeSize = (value) => {
    setSize(Number(value));
    setPage(0);
    setSelected([]);
  };

  const searchNow = (e) => {
    e.preventDefault();
    setQuery(search.trim());
    setPage(0);
    setSelected([]);
  };

  const clearSearch = () => {
    setSearch("");
    setQuery("");
    setPage(0);
    setSelected([]);
  };

  // ---------- Selection ----------

  const toggleLine = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const allSelected = lines.length > 0 && lines.every((l) => selected.includes(l.lineId));
  const toggleAll = () => setSelected(allSelected ? [] : lines.map((l) => l.lineId));

  const selectedLines = lines.filter((l) => selected.includes(l.lineId));

  // With a vendor: only the items of one vendor can be ticked together
  const lockedVendor =
    group === "WITH_VENDOR" && selectedLines.length > 0
      ? { id: selectedLines[0].vendorId, name: selectedLines[0].vendorName }
      : null;

  const selectAllOfVendor = () =>
    setSelected(lines.filter((l) => l.vendorId === lockedVendor.id).map((l) => l.lineId));

  // ---------- Actions ----------

  const runAction = async (request, title) => {
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await request();
      setSent({ title, ...data }); // vendorName, count, message, whatsappUrl
      setSelected([]);
      setReload((n) => n + 1);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const assign = (title) =>
    runAction(
      () => api.post("/api/admin/dry-clean/assign", { lineIds: selected, vendorId: Number(vendorId) }),
      title
    );

  const receive = () =>
    runAction(() => api.post("/api/admin/dry-clean/receive", { lineIds: selected }), "Items received back");

  const messageAgain = () =>
    runAction(() => api.post("/api/admin/dry-clean/message", { lineIds: selected }), "Message for the vendor");

  // ---------- Add vendor ----------

  const openAddVendor = () => {
    setVendorError(null);
    setVendorForm({ name: "", mobile: "" });
  };

  const setVendorMobile = (value) => {
    let digits = value.replace(/\D/g, "");
    if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
    setVendorForm((f) => ({ ...f, mobile: digits.slice(0, 10) }));
  };

  const saveVendor = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!vendorForm.name.trim()) return setVendorError({ type: "error", text: "Enter the vendor name" });
    if (!/^[6-9]\d{9}$/.test(vendorForm.mobile)) {
      return setVendorError({ type: "error", text: "Enter a valid 10-digit mobile number" });
    }

    setBusy(true);
    setVendorError(null);
    try {
      const { data } = await api.post("/api/admin/vendors", {
        name: vendorForm.name.trim(),
        mobile: vendorForm.mobile,
      });
      setVendors((list) => [...list, data].sort((a, b) => a.name.localeCompare(b.name)));
      setVendorId(String(data.id));
      setVendorForm(null);
      setNotice({ type: "success", text: `Vendor "${data.name}" added` });
    } catch (err) {
      setVendorError({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  // ---------- Page ----------

  const hasSelect = group !== "RECEIVED";
  const hasVendorColumn = group !== "NO_VENDOR";
  const colCount = 4 + (hasSelect ? 1 : 0) + (hasVendorColumn ? 1 : 0);

  const from = totalElements === 0 ? 0 : page * size + 1;
  const to = Math.min((page + 1) * size, totalElements);

  const vendorSelect = (
    <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} aria-label="Vendor">
      <option value="">Select vendor</option>
      {activeVendors.map((v) => (
        <option key={v.id} value={v.id}>{v.name} (+91 {v.mobile})</option>
      ))}
    </select>
  );

  const emptyText = query
    ? `No items found for “${query}”.`
    : group === "NO_VENDOR"
      ? "No dry clean items are waiting. Make sure your Dry Clean service is marked Outsourced on the Services page."
      : group === "WITH_VENDOR"
        ? "No items are with a vendor right now."
        : "No items have come back from a vendor yet.";

  return (
    <>
      <div className="dc-top">
        <div className="page-head">
          <h1>Dry Clean</h1>
          <p className="muted">
            Items that go to a vendor, from orders that are not delivered yet.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={openAddVendor}>
          <Plus size={16} /> Add vendor
        </button>
      </div>

      {!vendorForm && !sent && <Notice notice={notice} onClose={() => setNotice(null)} />}

      <div className="dc-tabs" role="tablist">
        {GROUPS.map((g) => (
          <button key={g.key} type="button" role="tab" aria-selected={group === g.key}
                  className={`dc-tab ${group === g.key ? "active" : ""}`}
                  onClick={() => changeGroup(g.key)}>
            {g.label}
            <span className="dc-count">{counts[g.countKey]}</span>
          </button>
        ))}
      </div>

      <form className="orders-search" onSubmit={searchNow} role="search">
        <Search size={18} className="search-icon" aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by order no, name, mobile or item"
          aria-label="Search dry clean items"
        />
        {search && (
          <button type="button" className="search-clear" onClick={clearSearch} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </form>

      {group === "NO_VENDOR" && selected.length > 0 && (
        <div className="dc-toolbar">
          <span className="dc-selected-text">{selected.length} selected</span>
          {vendorSelect}
          <button type="button" className="btn btn-primary"
                  disabled={busy || !vendorId} onClick={() => assign("Items sent to vendor")}>
            {busy ? "Saving..." : "Send to vendor"}
          </button>
        </div>
      )}

      {group === "WITH_VENDOR" && selected.length > 0 && lockedVendor && (
        <div className="dc-toolbar">
          <span className="dc-selected-text">
            {selected.length} selected · {lockedVendor.name}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={selectAllOfVendor}>
            Select all of {lockedVendor.name}
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={receive}>
            <Check size={16} /> Mark received
          </button>
          <button type="button" className="btn btn-whatsapp" disabled={busy} onClick={messageAgain}>
            <MessageCircle size={16} /> Message vendor
          </button>
          <span className="dc-change">
            {vendorSelect}
            <button type="button" className="btn btn-ghost" disabled={busy || !vendorId}
                    onClick={() => assign("Vendor changed")}>
              Change vendor
            </button>
          </span>
        </div>
      )}

      <div className="panel table-wrap cards-panel">
        <table className={`table table-cards ${loading ? "is-loading" : ""}`}>
          <thead>
            <tr>
              {hasSelect && (
                <th style={{ width: 44 }}>
                  {group === "NO_VENDOR" && (
                    <input type="checkbox" className="dc-check" checked={allSelected}
                           aria-label="Select all items on this page" onChange={toggleAll} />
                  )}
                </th>
              )}
              <th>Order</th><th>Customer</th><th>Item</th><th>Dates</th>
              {hasVendorColumn && <th>Vendor</th>}
            </tr>
          </thead>
          <tbody>
            {loading && lines.length === 0 && (
              <tr><td colSpan={colCount} className="empty">Loading...</td></tr>
            )}
            {!loading && lines.length === 0 && (
              <tr><td colSpan={colCount} className="empty">{emptyText}</td></tr>
            )}

            {lines.map((l) => {
              const ticked = selected.includes(l.lineId);
              const blocked = !ticked && lockedVendor && l.vendorId !== lockedVendor.id;

              return (
                <tr key={l.lineId} className={ticked ? "dc-selected" : ""}>
                  {hasSelect && (
                    <td data-label="Select">
                      <input type="checkbox" className="dc-check" checked={ticked} disabled={blocked}
                             aria-label={`Select ${l.itemName} of order ${l.orderNo}`}
                             title={blocked ? "Select items of one vendor at a time" : undefined}
                             onChange={() => toggleLine(l.lineId)} />
                    </td>
                  )}
                  <td className="item-name" data-label="Order">{l.orderNo}</td>
                  <td data-label="Customer">
                    {l.customerName}
                    <span className="item-meta">+91 {l.mobile}</span>
                  </td>
                  <td data-label="Item">
                    <strong>{l.itemName} - {l.serviceName}</strong>
                    <span className="item-meta">{qtyText(l)}</span>
                  </td>
                  <td data-label="Dates" style={{ whiteSpace: "nowrap" }}>
                    <span className="item-meta">Ordered</span>
                    {showDate(l.orderDate?.slice(0, 10))}
                    <span className="item-meta" style={{ marginTop: 6 }}>Expected</span>
                    {showDate(l.expectedDate)}
                  </td>
                  {hasVendorColumn && (
                    <td data-label="Vendor">
                      {l.vendorName}
                      {l.vendorAssignedAt && (
                        <span className="item-meta">Given {formatDateTime(l.vendorAssignedAt)}</span>
                      )}
                      {l.vendorReceivedAt && (
                        <span className="item-meta">Received {formatDateTime(l.vendorReceivedAt)}</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalElements > 0 && (
        <div className="panel pager">
          <span className="pager-info">
            Showing {from}-{to} of {totalElements} items
          </span>

          <div className="pager-controls">
            <button type="button" className="pager-btn" disabled={loading || page === 0}
                    onClick={() => goTo(page - 1)} aria-label="Previous page">
              <ChevronLeft size={16} />
            </button>

            {pageList(page, totalPages).map((p) =>
              typeof p === "string" ? (
                <span key={p} className="pager-gap">…</span>
              ) : (
                <button key={p} type="button"
                        className={`pager-btn pager-num ${p === page ? "active" : ""}`}
                        disabled={loading} onClick={() => goTo(p)}>
                  {p + 1}
                </button>
              )
            )}

            <button type="button" className="pager-btn" disabled={loading || page >= totalPages - 1}
                    onClick={() => goTo(page + 1)} aria-label="Next page">
              <ChevronRight size={16} />
            </button>
          </div>

          <label className="pager-size">
            Per page
            <select value={size} onChange={(e) => changeSize(e.target.value)}>
              {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
      )}

      {vendorForm && (
        <div className="modal-backdrop" onClick={() => { if (!busy) setVendorForm(null); }}>
          <form className="modal" role="dialog" aria-modal="true"
                onClick={(e) => e.stopPropagation()} onSubmit={saveVendor}>
            <div className="modal-head">
              <div>
                <h2>Add vendor</h2>
                <p className="muted">The dry cleaner who takes your items. Messages go to this WhatsApp number.</p>
              </div>
              <button type="button" className="modal-close" aria-label="Close"
                      onClick={() => setVendorForm(null)}>
                <X size={20} />
              </button>
            </div>

            <Notice notice={vendorError} onClose={() => setVendorError(null)} />

            <div className="field">
              <label htmlFor="v-name">Vendor name</label>
              <input id="v-name" type="text" maxLength={100} autoFocus value={vendorForm.name}
                     onChange={(e) => setVendorForm((f) => ({ ...f, name: e.target.value }))} />
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="v-mobile">Mobile number</label>
              <div className="mobile-wrap">
                <span className="mobile-prefix">+91</span>
                <input id="v-mobile" type="tel" inputMode="numeric" value={vendorForm.mobile}
                       placeholder="10 digit number"
                       onChange={(e) => setVendorMobile(e.target.value)} />
              </div>
            </div>

            <div className="actions" style={{ marginTop: 18 }}>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? "Saving..." : "Save vendor"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setVendorForm(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {sent && (
        <div className="modal-backdrop" onClick={() => setSent(null)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 className="delivered-ok"><Check size={20} /> {sent.title}</h2>
                <p className="muted">{sent.vendorName} · {sent.count} {sent.count === 1 ? "line" : "lines"}</p>
              </div>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setSent(null)}>
                <X size={20} />
              </button>
            </div>

            <h2>WhatsApp message</h2>
            <pre className="wa-preview">{sent.message}</pre>

            <div className="actions">
              <a className="btn btn-whatsapp" href={sent.whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle size={18} /> Send to {sent.vendorName}
              </a>
              <button type="button" className="btn btn-ghost" onClick={() => setSent(null)}>Close</button>
            </div>
            <p className="muted" style={{ marginTop: 12 }}>
              WhatsApp opens with this message ready. Press Send there.
            </p>
          </div>
        </div>
      )}
    </>
  );
}