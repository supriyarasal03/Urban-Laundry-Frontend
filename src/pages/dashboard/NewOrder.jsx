import { useEffect, useMemo, useState } from "react";
import { MessageCircle, Plus, Trash2 } from "lucide-react";
import api from "../../api.js";
import Notice from "../../components/Notice.jsx";
import { ImagePicker} from "../../components/OrderImages.jsx";
import { errorMessage, money } from "../../utils.js";
import CameraCapture from "../../components/CameraCapture.jsx";
import { releasePhotos } from "../../components/OrderImages.jsx";
import "./NewOrder.css";

let nextKey = 1;
const newLine = () => ({ key: nextKey++, itemId: "", serviceId: "", quantity: "", price: "" });
const EMPTY_CUSTOMER = { customerName: "", mobile: "", address: "" };

// Date as yyyy-mm-dd in the local time zone, n days from today
const daysFromToday = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

// 2026-12-13 -> 13-12-2026
const showDate = (iso) => (iso ? iso.split("-").reverse().join("-") : "");

// Normal time to get the clothes ready: today + 2 days (staff can change it)
const DEFAULT_DAYS = 2;

export default function NewOrder() {
  const [items, setItems] = useState([]);
  const [services, setServices] = useState([]);
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [expectedDate, setExpectedDate] = useState(daysFromToday(DEFAULT_DAYS));
  const [lines, setLines] = useState([newLine()]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [created, setCreated] = useState(null);
  const [photos, setPhotos] = useState([]); // up to 3 photos of the clothes

  useEffect(() => {
    Promise.all([api.get("/api/admin/services"), api.get("/api/admin/items")])
      .then(([s, i]) => {
        setServices(s.data);
        setItems(i.data);
      })
      .catch((err) => setNotice({ type: "error", text: errorMessage(err) }))
      .finally(() => setLoading(false));
  }, []);

  const activeServiceIds = useMemo(
    () => new Set(services.filter((s) => s.active).map((s) => s.id)),
    [services]
  );

  const itemsById = useMemo(
    () => Object.fromEntries(items.map((i) => [i.id, i])),
    [items]
  );

  // Prices of an item that belong to an active service
  const pricesOf = (item) => item.prices.filter((p) => activeServiceIds.has(p.serviceId));

  // Orderable entries: normal items, and sizes grouped under their main item
  const { plain, groups } = useMemo(() => {
    const parents = new Map(items.filter((i) => !i.parentId).map((i) => [i.id, i]));
    const plainList = [];
    const groupMap = new Map();
    const hasPrice = (i) => i.prices.some((p) => activeServiceIds.has(p.serviceId));

    items.forEach((i) => {
      if (!i.active || !hasPrice(i)) return;

      if (i.parentId) {
        const parent = parents.get(i.parentId);
        if (!parent || !parent.active) return;
        if (!groupMap.has(parent.id)) {
          groupMap.set(parent.id, { name: parent.name, order: parent.sortOrder ?? 0, sizes: [] });
        }
        groupMap.get(parent.id).sizes.push(i);
      } else if (!i.hasSizes) {
        plainList.push(i);
      }
    });

    return {
      plain: plainList,
      groups: [...groupMap.values()].sort((a, b) => a.order - b.order),
    };
  }, [items, activeServiceIds]);

  // ---------- Line helpers ----------

  const setLine = (key, patch) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // The price box is filled with the catalog price. Staff can type a different price in it.
  const pickItem = (key, itemId) => {
    const item = itemsById[itemId];
    const options = item ? pricesOf(item) : [];
    const only = options.length === 1 ? options[0] : null;
    setLine(key, {
      itemId,
      serviceId: only ? String(only.serviceId) : "",
      price: only && only.price != null ? String(only.price) : "",
    });
  };

  const pickService = (key, item, serviceId) => {
    const entry = item.prices.find((p) => String(p.serviceId) === serviceId);
    setLine(key, {
      serviceId,
      price: entry && entry.price != null ? String(entry.price) : "",
    });
  };

  // Everything derived from one line
  const info = (line) => {
    const item = itemsById[line.itemId];
    const entry = item ? item.prices.find((p) => String(p.serviceId) === line.serviceId) : null;
    const qty = Number(line.quantity);
    const price = Number(line.price);
    const amount = qty > 0 && price > 0 ? qty * price : 0;
    return { item, entry, amount };
  };

  const total = lines.reduce((sum, l) => sum + info(l).amount, 0);

  // ---------- Customer helpers ----------

  const setCustomerName = (value) => {
    // Allow letters from any language and spaces only
    const name = value.replace(/[^\p{L}\s]/gu, "");
    setCustomer((c) => ({ ...c, customerName: name }));
  };

  const setMobile = (value) => {
    let digits = value.replace(/\D/g, "");
    if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
    setCustomer((c) => ({ ...c, mobile: digits.slice(0, 10) }));
  };

  const setQuantity = (key, value, allowDecimal) => {
    let quantity = allowDecimal
      ? value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1")
      : value.replace(/\D/g, "");
    setLine(key, { quantity });
  };

  const setPrice = (key, value) => {
    const price = value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
    setLine(key, { price });
  };

  const validate = () => {
    if (!customer.customerName.trim()) return "Enter the customer name";
    if (!/^\p{L}[\p{L}\s]*$/u.test(customer.customerName.trim())) {
      return "Customer name can contain letters and spaces only";
    }
    if (!/^[6-9]\d{9}$/.test(customer.mobile)) return "Enter a valid 10-digit mobile number";
    if (!customer.address.trim()) return "Enter the complete address";

    if (!expectedDate) return "Select the expected delivery date";
    if (expectedDate < daysFromToday(0)) return "Expected date cannot be in the past";

    const seen = new Set();
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const n = i + 1;
      const { item, entry } = info(l);

      if (!item) return `Item ${n}: select an item`;
      if (!entry) return `Item ${n}: select a service`;

      const qty = Number(l.quantity);
      if (!(qty > 0)) return `Item ${n}: enter a quantity`;
      if (!item.allowDecimal && !Number.isInteger(qty)) {
        return `Item ${n}: quantity must be a whole number for ${item.name}`;
      }
      if (!(Number(l.price) > 0)) return `Item ${n}: enter a price`;

      const id = `${l.itemId}-${l.serviceId}`;
      if (seen.has(id)) {
        return `Item ${n}: same item and service is already added. Increase its quantity instead.`;
      }
      seen.add(id);
    }
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setNotice({ type: "error", text: problem });
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        customerName: customer.customerName.trim(),
        mobile: customer.mobile,
        address: customer.address.trim(),
        expectedDate,
        lines: lines.map((l) => ({
          itemId: Number(l.itemId),
          serviceId: Number(l.serviceId),
          quantity: Number(l.quantity),
          // The price shown on the screen is the price that is billed
          price: Number(l.price),
        })),
      };
      const { data } = await api.post("/api/admin/orders", payload);

      // The order is saved first, then its photos are uploaded.
      // If the upload fails the order is not lost, the staff is told about it.
      let photoWarning = "";
      if (photos.length > 0) {
        try {
          const body = new FormData();
          photos.forEach((p) => body.append("files", p.file));
          await api.post(`/api/admin/orders/${data.id}/images`, body, { timeout: 60000 });
        } catch (err) {
          photoWarning = `The order is saved, but the photos could not be saved: ${errorMessage(err)}`;
        }
      }
      setCreated({ ...data, photoCount: photoWarning ? 0 : photos.length, photoWarning });
      releasePhotos(photos);
      setPhotos([]);
      setCustomer(EMPTY_CUSTOMER);
      setExpectedDate(daysFromToday(DEFAULT_DAYS));
      setLines([newLine()]);
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  // ---------- After saving ----------

  if (created) {
    return (
      <>
        <div className="page-head">
          <h1>Order saved</h1>
        </div>

        <div className="panel">
          <h2>
            Order {created.orderNo} for {created.customerName}
          </h2>
          <p className="muted">
            Total: ₹{money(created.totalAmount)}
            {created.expectedDate && ` · Expected delivery: ${showDate(created.expectedDate)}`}
            {created.photoCount > 0 &&
              ` · ${created.photoCount} ${created.photoCount === 1 ? "photo" : "photos"} saved`}
          </p>
          {created.photoWarning && (
            <Notice notice={{ type: "error", text: created.photoWarning }} onClose={() => {}} />
          )}

          <h2 style={{ marginTop: 18 }}>WhatsApp message</h2>
          {/* The ``` marks only make the table fixed-width inside WhatsApp, so hide them here */}
          <pre className="wa-preview">{created.whatsappMessage.replaceAll("```", "")}</pre>

          <div className="actions">
            <a className="btn btn-whatsapp" href={created.whatsappUrl} target="_blank" rel="noreferrer">
              <MessageCircle size={18} /> Send on WhatsApp
            </a>
            <button className="btn btn-ghost" onClick={() => setCreated(null)}>
              New order
            </button>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            WhatsApp opens with this message ready. Press Send there.
          </p>
        </div>
      </>
    );
  }

  // ---------- Form ----------

  const noItems = !loading && plain.length === 0 && groups.length === 0;

  return (
    <>
      <div className="page-head">
        <h1>New Order</h1>
        <p className="muted">Enter the customer details, then add the items.</p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <form onSubmit={submit}>
        <div className="panel">
          <h2>Customer</h2>
          <div className="order-grid">
            <div className="field">
              <label htmlFor="c-name">Customer name</label>
              <input id="c-name" type="text" maxLength={100} value={customer.customerName}
                     onChange={(e) => setCustomerName(e.target.value)} />
            </div>

            <div className="field">
              <label htmlFor="c-mobile">Mobile number</label>
              <div className="mobile-wrap">
                <span className="mobile-prefix">+91</span>
                <input id="c-mobile" type="tel" inputMode="numeric" value={customer.mobile}
                       placeholder="10 digit number"
                       onChange={(e) => setMobile(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="c-expected">Expected delivery date</label>
              <input id="c-expected" type="date" value={expectedDate}
                     min={daysFromToday(0)}
                     onChange={(e) => setExpectedDate(e.target.value)} required />
              <span className="field-hint">This date is sent to the customer on WhatsApp.</span>
            </div>

            <div className="field full">
              <label htmlFor="c-address">Complete address</label>
              <textarea id="c-address" rows={3} maxLength={500} value={customer.address}
                        onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))} />
            </div>
          </div>
        </div>

        <div className="panel">
          <h2>Items</h2>

          {noItems && (
            <p className="muted">No items with prices yet. Add items and set their prices first.</p>
          )}

          {lines.map((l) => {
            const { item, entry, amount } = info(l);
            const serviceOptions = item ? pricesOf(item) : [];

            return (
              <div className="order-line" key={l.key}>
                <div className="field span-2">
                  <label>Item</label>
                  <select value={l.itemId} onChange={(e) => pickItem(l.key, e.target.value)}>
                    <option value="">Select item</option>
                    {plain.map((i) => (
                      <option key={i.id} value={i.id}>{i.name}</option>
                    ))}
                    {groups.map((g) => (
                      <optgroup key={g.name} label={g.name}>
                        {g.sizes.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="field span-2">
                  <label>Service</label>
                  <select value={l.serviceId} disabled={!item}
                          onChange={(e) => pickService(l.key, item, e.target.value)}>
                    <option value="">Select service</option>
                    {serviceOptions.map((p) => (
                      <option key={p.serviceId} value={p.serviceId}>
                        {p.serviceName}
                        {p.price != null ? ` - ₹${money(p.price)}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Quantity</label>
                  <div className="qty-wrap">
                    <input type="text" inputMode={item?.allowDecimal ? "decimal" : "numeric"}
                           value={l.quantity}
                           onChange={(e) => setQuantity(l.key, e.target.value, !!item?.allowDecimal)} />
                    {item && <span className="unit-tag">{item.unitName}</span>}
                  </div>
                </div>

                <div className="field">
                  <label>Price</label>
                  <input type="text" inputMode="decimal" value={l.price}
                         disabled={!entry}
                         placeholder={entry ? "enter price" : "-"}
                         onChange={(e) => setPrice(l.key, e.target.value)} />
                </div>

                <div className="order-amount">₹{money(amount)}</div>

                <button type="button" className="btn btn-danger btn-sm order-remove"
                        aria-label="Remove item" disabled={lines.length === 1}
                        onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}

          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }}
                  onClick={() => setLines((ls) => [...ls, newLine()])}>
            <Plus size={16} /> Add another item
          </button>

          <div className="order-total">
            <span>Total</span>
            <strong>₹{money(total)}</strong>
          </div>
        </div>

        <div className="panel">
          <h2>Photos of the clothes</h2>

                   <CameraCapture
            photos={photos}
            onChange={setPhotos}
            disabled={busy}
            min={0}
            deleteText="The photos are deleted when the order is delivered."
          />


        </div>

        <button className="btn btn-primary" disabled={busy || loading || noItems}>
          {busy ? "Saving..." : "Save order and prepare WhatsApp message"}
        </button>
      </form>
    </>
  );
}