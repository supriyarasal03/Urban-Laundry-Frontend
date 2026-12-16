import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import api from "../../api.js";
import Notice from "../../components/Notice.jsx";
import { errorMessage } from "../../utils.js";
import "./Orders.css"; // pagination
import "./Reports.css";

const PAGE_SIZE = 20;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const showDate = (value) => value.split("-").reverse().join("-");

export default function ReportCustomers() {
  const [params] = useSearchParams();
  const from = params.get("from") || "";
  const to = params.get("to") || "";

  const problem = !DATE.test(from) || !DATE.test(to)
    ? "The dates are missing. Go back to Reports and select the dates."
    : from > to ? "From date cannot be after To date." : "";

  const [page, setPage] = useState(0);
  const [list, setList] = useState({ content: [], totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (problem) return;
    let cancelled = false;
    setLoading(true);
    setNotice(null);

    api.get("/api/admin/reports/customers", {
      params: { from, to, page, size: PAGE_SIZE },
    })
      .then(({ data }) => {
        if (!cancelled) setList(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setList({ content: [], totalPages: 0, totalElements: 0 });
        setNotice({ type: "error", text: errorMessage(err) });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [from, to, page, problem]);

  // Going back keeps the dates the user had selected
  const backTo = problem ? "/dashboard/reports" : `/dashboard/reports?from=${from}&to=${to}`;
  const rows = problem ? [] : list.content;

  return (
    <>
      <Link to={backTo} className="rc-back">
        <ArrowLeft size={16} /> Back to Reports
      </Link>

      <div className="page-head">
        <h1>Customers{!problem && !loading ? ` (${list.totalElements})` : ""}</h1>
        <p className="muted">
          {problem || `Different mobile numbers with orders received from ${showDate(from)} to ${showDate(to)}.`}
        </p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="panel table-wrap cards-panel">
        <table className={`table table-cards ${loading ? "is-loading" : ""}`}>
          <thead>
            <tr><th>ID</th><th>Name</th><th>Mobile</th><th>Address</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan="4" className="empty">
                  {loading ? "Loading..." : problem ? "-" : "No customers in these dates."}
                </td>
              </tr>
            )}
            {rows.map((c, i) => (
              <tr key={c.mobile}>
                <td className="item-name" data-label="ID">{page * PAGE_SIZE + i + 1}</td>
                <td data-label="Name">{c.customerName}</td>
                <td data-label="Mobile">+91 {c.mobile}</td>
                <td className="rc-address" data-label="Address">{c.address}</td>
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
    </>
  );
}
