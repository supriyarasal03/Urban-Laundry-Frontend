import { useEffect, useState } from "react";
import {
  Banknote, CalendarClock, Check, ChevronLeft, ChevronRight, MessageCircle, Search, Smartphone, Trash2, X,
} from "lucide-react";
import api from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Notice from "../../components/Notice.jsx";
import { OrderPhotos } from "../../components/OrderImages.jsx";
import UpiQr from "../../components/UpiQr.jsx";
import { errorMessage, money } from "../../utils.js";
import "./Orders.css";

const PAGE_SIZES = [10, 25, 50];

const PAY_MODES = [
  { value: "CASH", label: "Cash", icon: Banknote },
  { value: "UPI", label: "UPI", icon: Smartphone },
];

const isDelivered = (o) => o.status === "DELIVERED";

const paymentLabel = (mode) => {
  if (mode === "CASH") return "Cash";
  if (mode === "UPI") return "UPI";
  return mode;
};

const formatDate = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

// 2026-12-13 -> 13-12-2026
const formatExpected = (iso) => iso.split("-").reverse().join("-");

// Today as yyyy-mm-dd in the local time of this computer
const todayIso = () => new Date().toLocaleDateString("en-CA");

const daysLate = (iso) => Math.round((new Date(todayIso()) - new Date(iso)) / 86400000);

const maxDateIso = () => {
  const d = new Date();
  d.setDate(d.getDate() + 365);
  return d.toLocaleDateString("en-CA");
};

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

// delayed = true shows the "Delayed Orders" tab: same screen, only late orders
export default function Orders({ delayed = false }) {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0); // starts from 0
  const [size, setSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [selected, setSelected] = useState(null); // order shown in the delivery dialog
  const [payMode, setPayMode] = useState("");     // CASH or UPI, chosen in the dialog
  const [busy, setBusy] = useState(false);

  const [toDelete, setToDelete] = useState(null); // order waiting for delete confirmation
  const [dateOrder, setDateOrder] = useState(null); // order shown in the change date dialog
  const [newDate, setNewDate] = useState("");
  const [dateSaved, setDateSaved] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);  // change it to load the list again

  const [search, setSearch] = useState(""); // what the user is typing
  const [query, setQuery] = useState("");   // the search that is sent to the server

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

    const params = { page, size };
    if (query) params.q = query;

    api.get(delayed ? "/api/admin/orders/delayed" : "/api/admin/orders", { params })
      .then(({ data }) => {
        if (cancelled) return;
        // The page no longer exists (for example after a size change): go to the last one
        if (data.totalPages > 0 && page >= data.totalPages) {
          setPage(data.totalPages - 1);
          return;
        }
        setOrders(data.content);
        setTotalPages(data.totalPages);
        setTotalElements(data.totalElements);
      })
      .catch((err) => {
        if (!cancelled) setNotice({ type: "error", text: errorMessage(err) });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [delayed, page, size, query, reloadKey]);

  const goTo = (n) => {
    setPage(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeSize = (value) => {
    setSize(Number(value));
    setPage(0);
  };

  // Enter key: search right away, without waiting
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

  const openDialog = (order) => {
    setSelected(order);
    setPayMode("");
    setNotice(null);
  };

  const closeDialog = () => {
    setSelected(null);
    setPayMode("");
    setNotice(null);
    // A delivered order is no longer delayed
    if (delayed) setReloadKey((k) => k + 1);
  };

  const openDateDialog = (order) => {
    setDateOrder(order);
    setNewDate("");
    setDateSaved(false);
    setNotice(null);
  };

  const closeDateDialog = () => {
    setDateOrder(null);
    setNotice(null);
    if (dateSaved) setReloadKey((k) => k + 1);
  };

  const saveDate = async () => {
    if (!newDate) return;
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await api.patch(`/api/admin/orders/${dateOrder.id}/expected-date`, {
        expectedDate: newDate,
      });
      setDateOrder(data);
      setDateSaved(true);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const markDelivered = async () => {
    if (!payMode) return;
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await api.patch(`/api/admin/orders/${selected.id}/deliver`, {
        paymentMode: payMode,
      });
      setOrders((list) => list.map((o) => (o.id === data.id ? data : o)));
      setSelected(data);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const deleteOrder = async () => {
    const target = toDelete;
    setBusy(true);
    setNotice(null);
    try {
      await api.delete(`/api/admin/orders/${target.id}`);

          setNotice({ type: "success", text: `Order ${target.orderNo} moved to Deleted Orders` });


      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setToDelete(null);
      setBusy(false);
    }
  };

  const from = totalElements === 0 ? 0 : page * size + 1;
  const to = Math.min((page + 1) * size, totalElements);

  return (
    <>
      <div className="page-head">
        <h1>{delayed ? "Delayed Orders" : "Orders"}</h1>
        <p className="muted">
          {query
            ? `${totalElements} ${totalElements === 1 ? "order" : "orders"} found for “${query}”.`
            : delayed
              ? `Expected date is over, not delivered yet${totalElements > 0 ? ` (${totalElements} in total)` : ""}.`
              : `All your orders, newest first${totalElements > 0 ? ` (${totalElements} in total)` : ""}.`}
        </p>
      </div>

      {!selected && !dateOrder && <Notice notice={notice} onClose={() => setNotice(null)} />}

      <form className="orders-search" onSubmit={searchNow} role="search">
        <Search size={18} className="search-icon" aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, mobile or order number"
          aria-label="Search orders"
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
              <th>Order</th><th>Customer</th><th>Items</th><th>Total</th>
              <th>Status</th><th>Date</th><th>WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {loading && orders.length === 0 && (
              <tr><td colSpan="7" className="empty">Loading...</td></tr>
            )}
            {!loading && orders.length === 0 && (
              <tr>
                <td colSpan="7" className="empty">
                  {query
                    ? `No orders found for “${query}”.`
                    : delayed ? "No delayed orders. Everything is on time." : "No orders yet."}
                  {query && (
                    <>
                      {" "}
                      <button type="button" className="search-reset" onClick={clearSearch}>
                        {delayed ? "Show all delayed orders" : "Show all orders"}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            )}

            {orders.map((o) => (
              <tr key={o.id}>
                <td className="item-name" data-label="Order">{o.orderNo}</td>
                <td data-label="Customer">
                  {o.customerName}
                  <span className="item-meta">+91 {o.mobile}</span>
                </td>
                <td data-label="Items">
                  {o.lines.map((l, i) => (
                    <div key={i}>
                      {l.itemName} - {l.serviceName} x {Number(l.quantity)} {l.unitName}
                    </div>
                  ))}
                  <OrderPhotos orderId={o.id} imageIds={o.imageIds || []} />
                </td>
                <td data-label="Total">₹{money(o.totalAmount)}</td>
                <td data-label="Status">
                  {delayed && !isDelivered(o) ? (
                    <span className="badge badge-late">
                      {daysLate(o.expectedDate)} {daysLate(o.expectedDate) === 1 ? "day" : "days"} late
                    </span>
                  ) : (
                    <span className={`badge ${isDelivered(o) ? "badge-on" : "badge-info"}`}>
                      {isDelivered(o) ? "Delivered" : "Received"}
                    </span>
                  )}
                  {isDelivered(o) && o.paymentMode && (
                    <span className="item-meta">Paid by {paymentLabel(o.paymentMode)}</span>
                  )}
                </td>
                <td data-label="Date" style={{ whiteSpace: "nowrap" }}>
                  <span className="item-meta">Received</span>
                  {formatDate(o.createdAt)}
                  {o.expectedDate && (
                    <>
                      <span className="item-meta" style={{ marginTop: 8 }}>Expected</span>
                      {formatExpected(o.expectedDate)}
                    </>
                  )}
                  {isDelivered(o) && o.deliveredAt && (
                    <>
                      <span className="item-meta" style={{ marginTop: 8 }}>Delivered</span>
                      {formatDate(o.deliveredAt)}
                    </>
                  )}
                </td>
                <td data-label="Actions">
                  <div className={`actions ${delayed ? "delayed-actions" : ""}`}>
                    {isDelivered(o) ? (
                      <button type="button" className="btn btn-whatsapp btn-sm" disabled
                              title="Order is already delivered">
                        <MessageCircle size={14} /> Send
                      </button>
                    ) : (
                      <a className="btn btn-whatsapp btn-sm" href={delayed ? o.delayUrl : o.whatsappUrl} target="_blank" rel="noreferrer">
                        <MessageCircle size={14} /> Send
                      </a>
                    )}
                    <button type="button"
                            className={`btn btn-sm ${isDelivered(o) ? "btn-ghost" : "btn-primary"}`}
                            onClick={() => openDialog(o)}>
                      <Check size={14} /> {isDelivered(o) ? "Delivery bill" : "Delivered"}
                    </button>

                    {delayed && !isDelivered(o) && (
                      <button type="button" className="btn btn-ghost btn-sm"
                              onClick={() => openDateDialog(o)}>
                        <CalendarClock size={14} /> Change date
                      </button>
                    )}

                    <button type="button" className="btn btn-danger btn-sm"
                            onClick={() => setToDelete(o)}>
                      <Trash2 size={14} /> Delete
                    </button>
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
            Showing {from}-{to} of {totalElements} orders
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
                        disabled={loading}
                        onClick={() => goTo(p)}>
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

      {selected && (
        <div className="modal-backdrop" onClick={closeDialog}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                {isDelivered(selected) ? (
                  <h2 className="delivered-ok"><Check size={20} /> Order delivered successfully</h2>
                ) : (
                  <h2>Confirm delivery</h2>
                )}
                <p className="muted">{selected.orderNo} - {selected.customerName}</p>
                {isDelivered(selected) && selected.deliveredAt && (
                  <p className="muted">Delivered on {formatDate(selected.deliveredAt)}</p>
                )}
              </div>
              <button type="button" className="modal-close" onClick={closeDialog} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <Notice notice={notice} onClose={() => setNotice(null)} />

            <table className="bill">
              <tbody>
                {selected.lines.map((l, i) => (
                  <tr key={i}>
                    <td>
                      {l.itemName} - {l.serviceName}
                      <span className="bill-sub">
                        {Number(l.quantity)} {l.unitName} × ₹{money(l.unitPrice)}
                      </span>
                    </td>
                    <td>₹{money(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!isDelivered(selected) && (
              <OrderPhotos orderId={selected.id} imageIds={selected.imageIds || []} />
            )}

            <div className="order-total">
              <span>Total amount</span>
              <strong>₹{money(selected.totalAmount)}</strong>
            </div>

            {isDelivered(selected) ? (
              <>
                {selected.paymentMode && (
                  <div className="order-total paid-row">
                    <span>Payment received by {paymentLabel(selected.paymentMode)}</span>
                    <strong>₹{money(selected.totalAmount)}</strong>
                  </div>
                )}

                <h2 style={{ marginTop: 18 }}>WhatsApp message</h2>
                {/* The ``` marks only make the table fixed-width inside WhatsApp, so hide them here */}
                <pre className="wa-preview">{selected.deliveryMessage.replaceAll("```", "")}</pre>
                <div className="actions">
                  <a className="btn btn-whatsapp" href={selected.deliveryUrl} target="_blank" rel="noreferrer">
                    <MessageCircle size={18} /> Send on WhatsApp
                  </a>
                  <button type="button" className="btn btn-ghost" onClick={closeDialog}>Close</button>
                </div>
              </>
            ) : (
              <>
                <fieldset className="pay-options">
                  <legend>How did the customer pay?</legend>
                  {PAY_MODES.map(({ value, label, icon: Icon }) => (
                    <label key={value} className={`pay-option ${payMode === value ? "selected" : ""}`}>
                      <input
                        type="radio"
                        name="payMode"
                        value={value}
                        checked={payMode === value}
                        onChange={() => setPayMode(value)}
                      />
                      <Icon size={20} />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
                {!payMode && <p className="pay-hint">Select Cash or UPI to continue.</p>}

                {payMode === "UPI" && (
                  <UpiQr upiUrl={selected.upiUrl} amount={selected.totalAmount} />
                )}

                <div className="actions" style={{ marginTop: 18 }}>
                  <button type="button" className="btn btn-primary"
                          disabled={busy || !payMode} onClick={markDelivered}>
                    {busy
                      ? "Saving..."
                      : payMode === "UPI"
                        ? "Payment received - mark delivered"
                        : "Mark as delivered"}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={closeDialog}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {dateOrder && (
        <div className="modal-backdrop" onClick={closeDateDialog}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                {dateSaved ? (
                  <h2 className="delivered-ok"><Check size={20} /> Delivery date changed</h2>
                ) : (
                  <h2>Change delivery date</h2>
                )}
                <p className="muted">{dateOrder.orderNo} - {dateOrder.customerName}</p>
                <p className="muted">
                  {dateSaved ? "New date" : "Expected date was"} {formatExpected(dateOrder.expectedDate)}
                </p>
              </div>
              <button type="button" className="modal-close" onClick={closeDateDialog} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <Notice notice={notice} onClose={() => setNotice(null)} />

            {dateSaved ? (
              <>
                <h2 style={{ marginTop: 18 }}>WhatsApp message</h2>
                <pre className="wa-preview">{dateOrder.delayMessage}</pre>
                <div className="actions">
                  <a className="btn btn-whatsapp" href={dateOrder.delayUrl} target="_blank" rel="noreferrer">
                    <MessageCircle size={18} /> Send on WhatsApp
                  </a>
                  <button type="button" className="btn btn-ghost" onClick={closeDateDialog}>Close</button>
                </div>
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="new-date">New delivery date</label>
                  <input id="new-date" type="date" className="date-input" value={newDate}
                         min={todayIso()} max={maxDateIso()}
                         onChange={(e) => setNewDate(e.target.value)} />
                </div>
                <div className="actions" style={{ marginTop: 18 }}>
                  <button type="button" className="btn btn-primary"
                          disabled={busy || !newDate} onClick={saveDate}>
                    {busy ? "Saving..." : "Save new date"}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={closeDateDialog}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

            {toDelete && (
        <ConfirmDialog
          title="Delete this order?"
          confirmLabel="Delete order"
          busy={busy}
          onConfirm={deleteOrder}
          onCancel={() => setToDelete(null)}
        >
          <p>
            <strong>{toDelete.orderNo}</strong> - {toDelete.customerName} (₹{money(toDelete.totalAmount)})
          </p>
          <p>
            The order will move to <strong>Deleted Orders</strong>. You can restore it from there
            or delete it permanently.
          </p>
          {isDelivered(toDelete) && (
            <p className="confirm-warn">
              This order is already delivered
              {toDelete.paymentMode ? ` and paid by ${paymentLabel(toDelete.paymentMode)}` : ""}.
              It will not be counted in your reports while it is deleted.
            </p>
          )}
        </ConfirmDialog>
      )}



    </>
  );
}