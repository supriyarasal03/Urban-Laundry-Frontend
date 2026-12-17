import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, Search, Trash2, X } from "lucide-react";
import api from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Notice from "../../components/Notice.jsx";
import { OrderPhotos } from "../../components/OrderImages.jsx";
import { errorMessage, money } from "../../utils.js";
import "./Orders.css"; // same table, search box, pager and dialog styles as Orders

const PAGE_SIZES = [10, 25, 50];

const formatDate = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

// 2026-12-13 -> 13-12-2026
const formatExpected = (iso) => iso.split("-").reverse().join("-");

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

export default function DeletedOrders() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0); // starts from 0
  const [size, setSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [toDelete, setToDelete] = useState(null); // order waiting for "delete permanently" confirmation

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

    api.get("/api/admin/orders/deleted", { params })
      .then(({ data }) => {
        if (cancelled) return;
        // The page no longer exists (for example after the last order of a page was removed)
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
  }, [page, size, query, reloadKey]);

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

  // ---------- Actions ----------

  const restoreOrder = async (order) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await api.patch(`/api/admin/orders/${order.id}/restore`);
      setNotice({ type: "success", text: `Order ${order.orderNo} restored. You can see it in Orders.` });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const deleteForever = async () => {
    const target = toDelete;
    setBusy(true);
    setNotice(null);
    try {
      await api.delete(`/api/admin/orders/${target.id}/permanent`);
      setNotice({ type: "success", text: `Order ${target.orderNo} deleted permanently` });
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
        <h1>Deleted Orders</h1>
        <p className="muted">
          {query
            ? `${totalElements} ${totalElements === 1 ? "order" : "orders"} found for “${query}”.`
            : `Orders you deleted. Restore an order to bring it back, or delete it permanently${
                totalElements > 0 ? ` (${totalElements} in total)` : ""
              }.`}
        </p>
      </div>

      {!toDelete && <Notice notice={notice} onClose={() => setNotice(null)} />}

      <form className="orders-search" onSubmit={searchNow} role="search">
        <Search size={18} className="search-icon" aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, mobile or order number"
          aria-label="Search deleted orders"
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
              <th>Status</th><th>Dates</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && orders.length === 0 && (
              <tr><td colSpan="7" className="empty">Loading...</td></tr>
            )}
            {!loading && orders.length === 0 && (
              <tr>
                <td colSpan="7" className="empty">
                  {query ? `No deleted orders found for “${query}”.` : "No deleted orders."}
                  {query && (
                    <>
                      {" "}
                      <button type="button" className="search-reset" onClick={clearSearch}>
                        Show all deleted orders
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
                  <span className={`badge ${o.status === "DELIVERED" ? "badge-on" : "badge-info"}`}>
                    {o.status === "DELIVERED" ? "Was delivered" : "Was not delivered"}
                  </span>
                  {o.status === "DELIVERED" && o.paymentMode && (
                    <span className="item-meta">Paid by {o.paymentMode === "UPI" ? "UPI" : "Cash"}</span>
                  )}
                </td>

                <td data-label="Dates" style={{ whiteSpace: "nowrap" }}>
                  <span className="item-meta">Received</span>
                  {formatDate(o.createdAt)}
                  {o.expectedDate && (
                    <>
                      <span className="item-meta" style={{ marginTop: 8 }}>Expected</span>
                      {formatExpected(o.expectedDate)}
                    </>
                  )}
                  {o.deletedAt && (
                    <>
                      <span className="item-meta" style={{ marginTop: 8 }}>Deleted</span>
                      {formatDate(o.deletedAt)}
                      {o.deletedBy && <span className="item-meta">by {o.deletedBy}</span>}
                    </>
                  )}
                </td>

                <td data-label="Actions">
                  <div className="actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy}
                            onClick={() => restoreOrder(o)}>
                      <RotateCcw size={14} /> Restore
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy}
                            onClick={() => setToDelete(o)}>
                      <Trash2 size={14} /> Delete permanently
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
            Showing {from}-{to} of {totalElements} {totalElements === 1 ? "order" : "orders"}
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

      {toDelete && (
        <ConfirmDialog
          title="Delete this order permanently?"
          confirmLabel="Delete permanently"
          busy={busy}
          onConfirm={deleteForever}
          onCancel={() => setToDelete(null)}
        >
          <p>
            <strong>{toDelete.orderNo}</strong> - {toDelete.customerName} (₹{money(toDelete.totalAmount)})
          </p>
          <p>
            The order, its bill and its photos will be removed for good. This cannot be undone
            and the order cannot be restored after this.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}