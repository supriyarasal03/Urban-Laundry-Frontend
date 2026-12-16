import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, IndianRupee, Trash2, TrendingDown } from "lucide-react";
import api from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Notice from "../../components/Notice.jsx";
import { errorMessage, money } from "../../utils.js";
import "./Orders.css";  // pagination
import "./Reports.css"; // KPI cards and date filter
import "./Loss.css";

const PAGE_SIZE = 10;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// yyyy-mm-dd in the local time of this computer
const iso = (date) => date.toLocaleDateString("en-CA");
const showDate = (value) => value.slice(0, 10).split("-").reverse().join("-");

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

const monthStart = () => {
  const d = new Date();
  d.setDate(1);
  return iso(d);
};

const PRESETS = [
  { label: "All time", range: () => ({ from: "", to: "" }) },
  { label: "Today", range: () => ({ from: daysAgo(0), to: daysAgo(0) }) },
  { label: "Last 7 days", range: () => ({ from: daysAgo(6), to: daysAgo(0) }) },
  { label: "This month", range: () => ({ from: monthStart(), to: daysAgo(0) }) },
];

const EMPTY_FORM = { customerName: "", mobile: "", item: "", amount: "" };
const EMPTY_LIST = { content: [], totalPages: 0, totalElements: 0 };

export default function Loss() {
  // Coming from the Reports page keeps the dates that were selected there
  const [searchParams] = useSearchParams();
  const [range, setRange] = useState(() => {
    const f = searchParams.get("from") || "";
    const t = searchParams.get("to") || "";
    return DATE.test(f) && DATE.test(t) ? { from: f, to: t } : { from: "", to: "" };
  });

  const [form, setForm] = useState(EMPTY_FORM);
  const [page, setPage] = useState(0);
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState(EMPTY_LIST);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [refresh, setRefresh] = useState(0); // change it to reload the data

  const { from, to } = range;
  const problem = from && to && from > to ? "From date cannot be after To date." : "";

  useEffect(() => {
    if (problem) return;
    let cancelled = false;
    setLoading(true);

    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;

    Promise.all([
      api.get("/api/admin/loss/summary", { params }),
      api.get("/api/admin/loss", { params: { ...params, page, size: PAGE_SIZE } }),
    ])
      .then(([s, l]) => {
        if (cancelled) return;
        setSummary(s.data);
        setList(l.data);
      })
      .catch((err) => {
        if (cancelled) return;
        setSummary(null);
        setList(EMPTY_LIST);
        setNotice({ type: "error", text: errorMessage(err) });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [from, to, page, problem, refresh]);

  const changeRange = (next) => {
    setRange(next);
    setPage(0);
  };

  const setField = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const amountNumber = Number(form.amount);
  const formValid =
    form.customerName.trim() &&
    /^\d{10}$/.test(form.mobile) &&
    form.item.trim() &&
    amountNumber > 0;

  const add = async (e) => {
    e.preventDefault();
    if (!formValid) return;
    setBusy(true);
    setNotice(null);
    try {
      await api.post("/api/admin/loss", {
        customerName: form.customerName.trim(),
        mobile: form.mobile,
        item: form.item.trim(),
        amount: amountNumber,
      });
      setForm(EMPTY_FORM);
      setPage(0);
      setRefresh((n) => n + 1);
      setNotice({ type: "success", text: "Loss record added" });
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
      await api.delete(`/api/admin/loss/${target.id}`);
      // If the last record of this page was deleted, go one page back
      if (list.content.length === 1 && page > 0) setPage(page - 1);
      setRefresh((n) => n + 1);
      setNotice({ type: "success", text: "Loss record deleted" });
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
      setToDelete(null);
    }
  };

  // Hide old numbers while the dates are not valid
  const data = problem ? null : summary;
  const rows = problem ? [] : list.content;

  return (
    <>
      <div className="page-head">
        <h1>Loss</h1>
        <p className="muted">
          Clothes damaged at the vendor. Add the money you paid back to the customer.
        </p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className={`loss-cards ${loading ? "is-loading" : ""}`}>
        <div className="report-card late">
          <span><IndianRupee size={16} /> Total loss</span>
          <strong>{data ? `₹${money(data.totalAmount)}` : "-"}</strong>
          <small>Paid back to customers</small>
        </div>
        <div className="report-card late">
          <span><TrendingDown size={16} /> Damaged items</span>
          <strong>{data ? data.count : "-"}</strong>
          <small>Loss records in these dates</small>
        </div>
      </div>

      <form className="panel" onSubmit={add}>
        <h2>Add a loss</h2>
        <div className="loss-form">
          <div className="field">
            <label htmlFor="loss-name">Customer name</label>
            <input id="loss-name" type="text" value={form.customerName} maxLength={100}
                   onChange={(e) => setField("customerName", e.target.value)}
                   placeholder="e.g. Sunita Patil" />
          </div>
          <div className="field">
            <label htmlFor="loss-mobile">Mobile number</label>
            <input id="loss-mobile" type="tel" inputMode="numeric" value={form.mobile} maxLength={10}
                   onChange={(e) => setField("mobile", e.target.value.replace(/\D/g, ""))}
                   placeholder="10 digit number" />
          </div>
          <div className="field">
            <label htmlFor="loss-item">Item</label>
            <input id="loss-item" type="text" value={form.item} maxLength={150}
                   onChange={(e) => setField("item", e.target.value)}
                   placeholder="e.g. Saree" />
          </div>
          <div className="field">
            <label htmlFor="loss-amount">Amount (₹)</label>
            <input id="loss-amount" type="number" inputMode="decimal" min="0" step="0.01"
                   value={form.amount}
                   onChange={(e) => setField("amount", e.target.value)}
                   placeholder="Paid to customer" />
          </div>
          <button className="btn btn-primary" disabled={busy || !formValid}>Add loss</button>
        </div>
      </form>

      <div className="panel report-filter">
        <label>
          From
          <input type="date" value={from} max={to || undefined}
                 onChange={(e) => changeRange({ from: e.target.value, to })} />
        </label>
        <label>
          To
          <input type="date" value={to} min={from || undefined}
                 onChange={(e) => changeRange({ from, to: e.target.value })} />
        </label>
        <div className="report-presets">
          {PRESETS.map((p) => {
            const r = p.range();
            const active = r.from === from && r.to === to;
            return (
              <button key={p.label} type="button" aria-pressed={active}
                      className={`btn btn-sm ${active ? "btn-primary" : "btn-ghost"}`}
                      onClick={() => changeRange(r)}>
                {p.label}
              </button>
            );
          })}
        </div>
        {problem && <p className="report-problem" role="alert">{problem}</p>}
      </div>

      <div className="panel table-wrap cards-panel">
        <table className={`table table-cards ${loading ? "is-loading" : ""}`}>
          <thead>
            <tr>
              <th>#</th><th>Customer</th><th>Item damaged</th>
              <th>Paid to customer</th><th>Date</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan="6" className="empty">
                  {loading ? "Loading..." : "No loss records in these dates."}
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>{page * PAGE_SIZE + i + 1}</td>
                <td className="item-name" data-label="Customer">
                  {r.customerName}
                  <span className="item-meta">+91 {r.mobile}</span>
                </td>
                <td data-label="Item damaged">{r.item}</td>
                <td data-label="Paid to customer" className="loss-amount">₹{money(r.amount)}</td>
                <td data-label="Date">{showDate(r.createdAt)}</td>
                <td data-label="Actions">
                  <div className="actions">
                    <button className="btn btn-sm btn-danger" disabled={busy}
                            onClick={() => setToDelete(r)}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!problem && list.totalPages > 1 && (
        <div className="panel pager">
          <span className="pager-info">Page {page + 1} of {list.totalPages}</span>
          <div className="pager-controls">
            <button type="button" className="pager-btn" disabled={loading || page === 0}
                    onClick={() => setPage(page - 1)} aria-label="Previous page">
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="pager-btn" disabled={loading || page >= list.totalPages - 1}
                    onClick={() => setPage(page + 1)} aria-label="Next page">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this loss record?"
          confirmLabel="Delete record"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        >
          <p><strong>{toDelete.customerName}</strong> - {toDelete.item}</p>
          <p>₹{money(toDelete.amount)} will be removed from the total loss.</p>
          <p>This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
