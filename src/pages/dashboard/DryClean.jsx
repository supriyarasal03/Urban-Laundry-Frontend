import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, MessageCircle, Plus, Search, X } from "lucide-react";
import api from "../../api.js";
import Notice from "../../components/Notice.jsx";
import CameraCapture from "../../components/CameraCapture.jsx";
import { OrderPhotos, releasePhotos } from "../../components/OrderImages.jsx";
import { errorMessage, money } from "../../utils.js";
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

const qtyText = (it) => `${Number(it.quantity)} ${it.unitName}`;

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

// One record = one order with all its dry clean items
const recordKey = (r) => `${r.orderId}-${r.vendorId ?? "none"}`;

// The items of a record, with the price of each
function ItemList({ record }) {
  const mixed = record.items.some((it) => it.serviceName !== record.items[0].serviceName);
  return (
    <>
      <ul className="dc-items">
        {record.items.map((it) => (
          <li key={it.lineId}>
            <span>
              <strong>{it.itemName}{mixed ? ` - ${it.serviceName}` : ""}</strong>
              <small>{qtyText(it)} × ₹{money(it.unitPrice)}</small>
            </span>
            <b>₹{money(it.lineTotal)}</b>
          </li>
        ))}
      </ul>
      <div className="dc-total">
        <span>{record.itemCount} {record.itemCount === 1 ? "item" : "items"}</span>
        <strong>₹{money(record.totalAmount)}</strong>
      </div>
    </>
  );
}

export default function DryClean() {
  const [group, setGroup] = useState("NO_VENDOR");
  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({ noVendor: 0, withVendor: 0, received: 0 });
  const [page, setPage] = useState(0); // starts from 0
  const [size, setSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(""); // what the user is typing
  const [query, setQuery] = useState("");   // the search that is sent to the server

  const [vendors, setVendors] = useState([]);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [reload, setReload] = useState(0);

  const [vendorForm, setVendorForm] = useState(null);   // { record, name, address, mobile, photos } while the form is open
  const [vendorError, setVendorError] = useState(null);
  const [receiving, setReceiving] = useState(null);     // record waiting for "items received" confirmation
  const [sent, setSent] = useState(null);               // message dialog after an action

  const activeVendors = useMemo(() => vendors.filter((v) => v.active), [vendors]);

  const loadVendors = () =>
    api.get("/api/admin/vendors")
      .then(({ data }) => setVendors(data))
      .catch((err) => setNotice({ type: "error", text: errorMessage(err) }));

  useEffect(() => { loadVendors(); }, []);

  // Search automatically a moment after the user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(0);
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
        setRecords(data.content);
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
    setNotice(null);
  };

  const goTo = (n) => {
    setPage(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeSize = (value) => {
    setSize(Number(value));
    setPage(0);
  };

  const searchNow = (e) => {
    e.preventDefault();
    setQuery(search.trim());
    setPage(0);
  };

  const clearSearch = () => {
    setSearch("");
    setQuery("");
    setPage(0);
  };

  // ---------- Actions on a record ----------

  // Runs a request that returns a WhatsApp message, then shows the message
  const runAction = async (request, title) => {
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await request();
      setSent({ title, ...data }); // vendorName, count, message, whatsappUrl
      setReload((n) => n + 1);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const messageAgain = (r) =>
    runAction(
      () => api.post(`/api/admin/dry-clean/orders/${r.orderId}/vendors/${r.vendorId}/message`),
      "Message for the vendor"
    );

  // The photos of these items are deleted on the server when they are received
  const receiveNow = async () => {
    const r = receiving;
    await runAction(
      () => api.post(`/api/admin/dry-clean/orders/${r.orderId}/vendors/${r.vendorId}/receive`),
      "Items received back"
    );
    setReceiving(null);
  };

  // ---------- Add vendor (form on a record) ----------

  const openAddVendor = (record) => {
    setVendorError(null);
    setNotice(null);
    setVendorForm({ record, name: "", address: "", mobile: "", photos: [] });
  };

  // Closes the form and frees the photos that were taken
  const closeVendorForm = () => {
    if (vendorForm) releasePhotos(vendorForm.photos);
    setVendorForm(null);
  };

  // Typing the name of a saved vendor fills its address and mobile number
  const setVendorName = (value) =>
    setVendorForm((f) => {
      const saved = activeVendors.find((v) => v.name.toLowerCase() === value.trim().toLowerCase());
      return saved
        ? { ...f, name: value, address: saved.address || "", mobile: saved.mobile }
        : { ...f, name: value };
    });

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
    if (vendorForm.photos.length < 1) {
      return setVendorError({ type: "error", text: "Take at least 1 photo of the items" });
    }

    setBusy(true);
    setVendorError(null);
    try {
      // multipart: "request" is the vendor (JSON), "files" are the 1 to 3 photos
      const body = new FormData();
      body.append(
        "request",
        new Blob(
          [JSON.stringify({
            name: vendorForm.name.trim(),
            address: vendorForm.address.trim(),
            mobile: vendorForm.mobile,
          })],
          { type: "application/json" }
        )
      );
      vendorForm.photos.forEach((p) => body.append("files", p.file));

      const { data } = await api.post(
        `/api/admin/dry-clean/orders/${vendorForm.record.orderId}/send`,
        body,
        { timeout: 60000 }
      );
      closeVendorForm();
      setSent({ title: "Items sent to vendor", ...data });
      setReload((n) => n + 1);
      loadVendors(); // a new vendor may have been saved
    } catch (err) {
      setVendorError({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  // ---------- Page ----------

  const hasVendorColumn = group !== "NO_VENDOR";
  const colCount = 5 + (hasVendorColumn ? 1 : 0);

  const from = totalElements === 0 ? 0 : page * size + 1;
  const to = Math.min((page + 1) * size, totalElements);

  const emptyText = query
    ? `No records found for “${query}”.`
    : group === "NO_VENDOR"
      ? "No dry clean items are waiting. Make sure your Dry Clean service is marked Outsourced on the Services page."
      : group === "WITH_VENDOR"
        ? "No items are with a vendor right now."
        : "No items have come back from a vendor yet.";

  const dialogOpen = !!vendorForm || !!receiving || !!sent;

  return (
    <>
      <div className="page-head">
        <h1>Dry Clean</h1>
        <p className="muted">
          Dry clean items of each order, from orders that are not delivered yet. Give the items of
          an order to a vendor (with photos), and mark them received when the vendor brings them back.
        </p>
      </div>

      {!dialogOpen && <Notice notice={notice} onClose={() => setNotice(null)} />}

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
          aria-label="Search dry clean records"
        />
        {search && (
          <button type="button" className="search-clear" onClick={clearSearch} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </form>

      <div className="panel table-wrap cards-panel">
        <table className={`table table-cards ${loading ? "is-loading" : ""}`}>
          <thead>
            <tr>
              <th>Order</th><th>Customer</th><th>Items</th><th>Dates</th>
              {hasVendorColumn && <th>Vendor</th>}
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && records.length === 0 && (
              <tr><td colSpan={colCount} className="empty">Loading...</td></tr>
            )}
            {!loading && records.length === 0 && (
              <tr><td colSpan={colCount} className="empty">{emptyText}</td></tr>
            )}

            {records.map((r) => (
              <tr key={recordKey(r)}>
                <td className="item-name" data-label="Order">{r.orderNo}</td>

                <td data-label="Customer">
                  {r.customerName}
                  <span className="item-meta">+91 {r.mobile}</span>
                </td>

                <td data-label="Items"><ItemList record={r} /></td>

                <td data-label="Dates" style={{ whiteSpace: "nowrap" }}>
                  <span className="item-meta">Ordered</span>
                  {showDate(r.orderDate?.slice(0, 10))}
                  <span className="item-meta" style={{ marginTop: 6 }}>Expected</span>
                  {showDate(r.expectedDate)}
                </td>

                {hasVendorColumn && (
                  <td data-label="Vendor">
                    <strong>{r.vendorName}</strong>
                    <span className="item-meta">+91 {r.vendorMobile}</span>
                    {r.vendorAddress && <span className="item-meta">{r.vendorAddress}</span>}
                    {r.vendorAssignedAt && (
                      <span className="item-meta">Given {formatDateTime(r.vendorAssignedAt)}</span>
                    )}
                    {r.vendorReceivedAt && (
                      <span className="item-meta">Received {formatDateTime(r.vendorReceivedAt)}</span>
                    )}

                    {/* Photos taken when the items were given (deleted when received) */}
                    {r.imageIds?.length > 0 && (
                      <OrderPhotos
                        orderId={r.orderId}
                        imageIds={r.imageIds}
                        basePath={`/api/admin/dry-clean/orders/${r.orderId}/vendors/${r.vendorId}/images`}
                      />
                    )}
                  </td>
                )}

                <td data-label="Actions">
                  <div className="dc-actions">
                    {group === "NO_VENDOR" && (
                      <button type="button" className="btn btn-primary btn-sm" disabled={busy}
                              onClick={() => openAddVendor(r)}>
                        <Plus size={14} /> Add vendor
                      </button>
                    )}

                    {group === "WITH_VENDOR" && (
                      <>
                        <button type="button" className="btn btn-primary btn-sm" disabled={busy}
                                onClick={() => setReceiving(r)}>
                          <Check size={14} /> Items received
                        </button>
                        <button type="button" className="btn btn-whatsapp btn-sm" disabled={busy}
                                onClick={() => messageAgain(r)}>
                          <MessageCircle size={14} /> Message vendor
                        </button>
                      </>
                    )}

                    {group === "RECEIVED" && <span className="badge badge-on">Received back</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalElements > 0 && (
        <div className="panel pager">
          <span className="pager-info">
            Showing {from}-{to} of {totalElements} {totalElements === 1 ? "record" : "records"}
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

      {/* Add vendor */}
      {vendorForm && (
        <div className="modal-backdrop" onClick={() => { if (!busy) closeVendorForm(); }}>
          <form className="modal" role="dialog" aria-modal="true"
                onClick={(e) => e.stopPropagation()} onSubmit={saveVendor}>
            <div className="modal-head">
              <div>
                <h2>Add vendor</h2>
                <p className="muted">
                  {vendorForm.record.orderNo} · {vendorForm.record.itemCount}{" "}
                  {vendorForm.record.itemCount === 1 ? "item" : "items"} · ₹{money(vendorForm.record.totalAmount)}
                </p>
              </div>
              <button type="button" className="modal-close" aria-label="Close"
                      disabled={busy} onClick={closeVendorForm}>
                <X size={20} />
              </button>
            </div>

            <Notice notice={vendorError} onClose={() => setVendorError(null)} />

            <div className="field">
              <label htmlFor="v-name">Vendor name</label>
              <input id="v-name" type="text" maxLength={100} autoFocus autoComplete="off"
                     list="vendor-list" value={vendorForm.name}
                     onChange={(e) => setVendorName(e.target.value)} />
              <datalist id="vendor-list">
                {activeVendors.map((v) => <option key={v.id} value={v.name} />)}
              </datalist>
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="v-address">Address</label>
              <input id="v-address" type="text" maxLength={255} value={vendorForm.address}
                     placeholder="Shop address (optional)"
                     onChange={(e) => setVendorForm((f) => ({ ...f, address: e.target.value }))} />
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

            <div className="field" style={{ marginTop: 12 }}>
              <label>Photos of the items (live camera)</label>
              <CameraCapture
                photos={vendorForm.photos}
                disabled={busy}
                onChange={(photos) => setVendorForm((f) => ({ ...f, photos }))}
              />
            </div>

            <p className="muted" style={{ marginTop: 12 }}>
              The items and their prices are sent to this WhatsApp number.
            </p>

            <div className="actions" style={{ marginTop: 16 }}>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? "Saving..." : "Save and send items"}
              </button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={closeVendorForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Items received: are you sure? */}
      {receiving && (
        <div className="modal-backdrop" onClick={() => { if (!busy) setReceiving(null); }}>
          <div className="modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2>Did the vendor give the items back?</h2>
                <p className="muted">{receiving.orderNo} · {receiving.vendorName}</p>
              </div>
              <button type="button" className="modal-close" aria-label="Close" disabled={busy}
                      onClick={() => setReceiving(null)}>
                <X size={20} />
              </button>
            </div>

            <ItemList record={receiving} />

            <p className="muted" style={{ marginTop: 12 }}>
              These items will move to "Received back", and a WhatsApp message to {receiving.vendorName} is prepared.
              The photos taken when the items were given will be deleted.
            </p>

            <div className="actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={receiveNow}>
                {busy ? "Saving..." : "Yes, items received"}
              </button>
              <button type="button" className="btn btn-ghost" autoFocus disabled={busy}
                      onClick={() => setReceiving(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp message after an action */}
      {sent && (
        <div className="modal-backdrop" onClick={() => setSent(null)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 className="delivered-ok"><Check size={20} /> {sent.title}</h2>
                <p className="muted">{sent.vendorName} · {sent.count} {sent.count === 1 ? "item" : "items"}</p>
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