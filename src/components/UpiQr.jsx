import { QRCodeSVG } from "qrcode.react";
import { money } from "../utils.js";
import "./UpiQr.css";

// Shows the payment QR for an order. upiUrl comes from the backend (upi://pay?...).
export default function UpiQr({ upiUrl, amount }) {
  if (!upiUrl) {
    return (
      <div className="upi-box upi-missing">
        UPI is not set up yet. Add <strong>app.upi.id</strong> in application.properties
        and restart the backend to show the QR code.
      </div>
    );
  }

  // Read the UPI ID and shop name back from the link, to show them under the QR
  const params = new URLSearchParams(upiUrl.split("?")[1] || "");
  const upiId = params.get("pa");
  const payee = params.get("pn");

  return (
    <div className="upi-box">
      <div className="upi-amount">Scan to pay ₹{money(amount)}</div>

      <div className="upi-qr">
        <QRCodeSVG value={upiUrl} size={200} level="M" />
      </div>

      <div className="upi-sub">Open any UPI app (GPay, PhonePe, Paytm...) and scan</div>
      {upiId && (
        <div className="upi-id">
          {payee ? `${payee} - ` : ""}{upiId}
        </div>
      )}
      <div className="upi-confirm">
        Press the button below only after the money shows in your UPI app.
      </div>
    </div>
  );
}