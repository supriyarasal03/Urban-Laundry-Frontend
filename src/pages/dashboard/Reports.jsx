import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock, IndianRupee, ClipboardList, TrendingDown, Users } from "lucide-react";
import api from "../../api.js";
import Notice from "../../components/Notice.jsx";
import { errorMessage, money } from "../../utils.js";
import "./Orders.css"; // pagination and "late" badge
import "./Reports.css";
import { Link, useSearchParams } from "react-router-dom";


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
  { label: "Today", range: () => ({ from: daysAgo(0), to: daysAgo(0) }) },
  { label: "Last 7 days", range: () => ({ from: daysAgo(6), to: daysAgo(0) }) },
  { label: "This month", range: () => ({ from: monthStart(), to: daysAgo(0) }) },
];

// First promised date of an order
const promised = (o) => o.originalExpectedDate || o.expectedDate;

// Days between the promised date and delivery (or today, if not delivered)
const daysLate = (o) => {
  const end = o.deliveredAt ? o.deliveredAt.slice(0, 10) : iso(new Date());
  return Math.round((new Date(end) - new Date(promised(o))) / 86400000);
};

export default function Reports() {

// Coming back from the customer list keeps the dates that were selected
const [searchParams] = useSearchParams();
const [range, setRange] = useState(() => {
  const f = searchParams.get("from") || "";
  const t = searchParams.get("to") || "";
  return DATE.test(f) && DATE.test(t) ? { from: f, to: t } : PRESETS[2].range();
});



  const [delayed, setDelayed] = useState(false); // which list tab is open
  const [page, setPage] = useState(0);
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState({ content: [], totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  const { from, to } = range;
  const problem = !from || !to
    ? "Select both From and To dates."
    : from > to ? "From date cannot be after To date." : "";

  useEffect(() => {
    if (problem) return;
    let cancelled = false;
    setLoading(true);
    setNotice(null);

    Promise.all([
      api.get("/api/admin/reports/summary", { params: { from, to } }),
      api.get("/api/admin/reports/orders", {
        params: { from, to, delayed, page, size: PAGE_SIZE },
      }),
    ])
      .then(([s, l]) => {
        if (cancelled) return;
        setSummary(s.data);
        setList(l.data);
      })
      .catch((err) => {
        if (cancelled) return;
        setSummary(null);
        setList({ content: [], totalPages: 0, totalElements: 0 });
        setNotice({ type: "error", text: errorMessage(err) });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [from, to, delayed, page, problem]);

  const changeRange = (next) => {
    setRange(next);
    setPage(0);
  };

  const openTab = (value) => {
    setDelayed(value);
    setPage(0);
    setList({ content: [], totalPages: 0, totalElements: 0 });
  };

  // Hide old numbers while the dates are not valid
  const data = problem ? null : summary;
  const rows = problem ? [] : list.content;

  return (
    <>
      <div className="page-head">
        <h1>Reports</h1>
        <p className="muted">Select dates to see orders, money received and customers.</p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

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

      <div className={`report-cards ${loading ? "is-loading" : ""}`}>
        <div className="report-card">
          <span><ClipboardList size={16} /> Orders</span>
          <strong>{data ? data.orderCount : "-"}</strong>
          <small>Received in these dates</small>
        </div>
        <div className="report-card">
          <span><IndianRupee size={16} /> Money received</span>
          <strong>{data ? `₹${money(data.totalReceived)}` : "-"}</strong>
          <small>
            {data ? `Cash ₹${money(data.cashReceived)}, UPI ₹${money(data.upiReceived)}` : "Paid at delivery"}
          </small>
        </div>


{data ? (
  <Link className="report-card report-card-link"
        to={`/dashboard/reports/customers?from=${from}&to=${to}`}>
    <span><Users size={16} /> Customers</span>
    <strong>{data.customerCount}</strong>
    <small>Different mobile numbers</small>
    <em className="report-card-go">View list <ArrowRight size={14} /></em>
  </Link>
) : (
  <div className="report-card">
    <span><Users size={16} /> Customers</span>
    <strong>-</strong>
    <small>Different mobile numbers</small>
  </div>
)}



        <div className="report-card late">
          <span><Clock size={16} /> Delayed orders</span>
          <strong>{data ? data.delayedCount : "-"}</strong>
          <small>Promised in these dates, late</small>
        </div>

        {data ? (
          <Link className="report-card report-card-link late"
                to={`/dashboard/loss?from=${from}&to=${to}`}>
            <span><TrendingDown size={16} /> Loss</span>
            <strong>₹{money(data.lossAmount)}</strong>
            <small>{data.lossCount} damaged {data.lossCount === 1 ? "item" : "items"}, paid to customers</small>
            <em className="report-card-go">View records <ArrowRight size={14} /></em>
          </Link>
        ) : (
          <div className="report-card late">
            <span><TrendingDown size={16} /> Loss</span>
            <strong>-</strong>
            <small>Paid to customers for damaged items</small>
          </div>
        )}
      </div>

      <div className="report-tabs">
        <button type="button" className={delayed ? "" : "active"} aria-pressed={!delayed}
                onClick={() => openTab(false)}>
          All orders{data ? ` (${data.orderCount})` : ""}
        </button>
        <button type="button" className={delayed ? "active" : ""} aria-pressed={delayed}
                onClick={() => openTab(true)}>
          Delayed{data ? ` (${data.delayedCount})` : ""}
        </button>
      </div>

      <div className="panel table-wrap cards-panel">
        <table className={`table table-cards ${loading ? "is-loading" : ""}`}>
          <thead>
            <tr>
              <th>Order</th><th>Customer</th><th>Total</th><th>Status</th>
              <th>Received</th><th>{delayed ? "Promised" : "Expected"}</th><th>Delivered</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan="7" className="empty">
                  {loading ? "Loading..." : delayed ? "No delayed orders in these dates." : "No orders in these dates."}
                </td>
              </tr>
            )}
            {rows.map((o) => {
              const done = o.status === "DELIVERED";
              const date = delayed ? promised(o) : o.expectedDate;
              return (
                <tr key={o.id}>
                  <td className="item-name" data-label="Order">{o.orderNo}</td>
                  <td data-label="Customer">
                    {o.customerName}
                    <span className="item-meta">+91 {o.mobile}</span>
                  </td>
                  <td data-label="Total">₹{money(o.totalAmount)}</td>
                  <td data-label="Status">
                    <span className={`badge ${delayed ? "badge-late" : done ? "badge-on" : "badge-info"}`}>
                      {delayed
                        ? `${daysLate(o)} ${daysLate(o) === 1 ? "day" : "days"} late`
                        : done ? "Delivered" : "Received"}
                    </span>
                    {delayed && <span className="item-meta">{done ? "Delivered late" : "Still pending"}</span>}
                  </td>
                  <td data-label="Received">{showDate(o.createdAt)}</td>
                  <td data-label={delayed ? "Promised" : "Expected"}>{date ? showDate(date) : "-"}</td>
                  <td data-label="Delivered">{o.deliveredAt ? showDate(o.deliveredAt) : "-"}</td>
                </tr>
              );
            })}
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
    </>
  );
}
