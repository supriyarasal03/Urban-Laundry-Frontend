import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ClipboardList, IndianRupee, Plus, Shirt, Sparkles } from "lucide-react";
import api from "../../api.js";

export default function Home() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    Promise.all([api.get("/api/admin/services"), api.get("/api/admin/items")])
      .then(([s, i]) => {
        const all = i.data;
        const parents = all.filter((x) => !x.parentId && x.active);
        const sizesOf = (id) => all.filter((x) => x.parentId === id && x.active);

        // An item still needs prices when it, or any of its sizes, has none
        const needsPrices = (p) => {
          if (p.hasSizes) {
            const sizes = sizesOf(p.id);
            return sizes.length === 0 || sizes.some((z) => z.prices.length === 0);
          }
          return p.prices.length === 0;
        };

        setStats({
          services: s.data.filter((x) => x.active).length,
          items: parents.length,
          needPrices: parents.filter(needsPrices).length,
        });
      })
      .catch(() => setStats(null));
  }, []);

  // Used only to tick the setup steps
  const stepDone = [
    !!stats && stats.services > 0,
    !!stats && stats.items > 0,
    !!stats && stats.items > 0 && stats.needPrices === 0,
  ];

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <p className="muted">Set up your services, items and prices here.</p>
      </div>

      <div className="stat-grid">
        <div className="stat stat-blue">
          <span className="stat-icon"><Sparkles size={22} /></span>
          <div>
            <b>{stats ? stats.services : "-"}</b>
            <span className="stat-label">Active services</span>
          </div>
        </div>
        <div className="stat stat-violet">
          <span className="stat-icon"><Shirt size={22} /></span>
          <div>
            <b>{stats ? stats.items : "-"}</b>
            <span className="stat-label">Active items</span>
          </div>
        </div>
        <div className="stat stat-amber">
          <span className="stat-icon"><IndianRupee size={22} /></span>
          <div>
            <b>{stats ? stats.needPrices : "-"}</b>
            <span className="stat-label">Items missing prices</span>
          </div>
        </div>
      </div>

      <div className="quick-grid">
        <Link to="/dashboard/new-order" className="quick quick-primary">
          <span className="quick-icon"><Plus size={22} /></span>
          <div>
            <strong>New order</strong>
            <small>Take clothes from a customer</small>
          </div>
          <ArrowRight size={18} className="quick-arrow" />
        </Link>
        <Link to="/dashboard/orders" className="quick">
          <span className="quick-icon"><ClipboardList size={22} /></span>
          <div>
            <strong>View orders</strong>
            <small>Deliver and send bills</small>
          </div>
          <ArrowRight size={18} className="quick-arrow" />
        </Link>
      </div>

      <div className="panel">
        <h2>Setup order</h2>
        <ol className="setup-list">
          <li className={stepDone[0] ? "done" : ""}>
            <span className="setup-dot">{stepDone[0] ? <Check size={14} /> : 1}</span>
            <div><Link to="/dashboard/services">Add your services</Link> (Ironing, Wash, Dry Clean...)</div>
          </li>
          <li className={stepDone[1] ? "done" : ""}>
            <span className="setup-dot">{stepDone[1] ? <Check size={14} /> : 2}</span>
            <div><Link to="/dashboard/items">Add your items</Link> (Shirt, Saree, Curtain with sizes...)</div>
          </li>
          <li className={stepDone[2] ? "done" : ""}>
            <span className="setup-dot">{stepDone[2] ? <Check size={14} /> : 3}</span>
            <div><Link to="/dashboard/prices">Set prices</Link> for every item, or every size</div>
          </li>
        </ol>
      </div>
    </>
  );
}
