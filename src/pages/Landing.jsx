import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Clock,
  Droplets,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Shirt,
  Sparkles,
  Truck,
  Wallet,
  Wind,
  Zap,
} from "lucide-react";
import "./Landing.css";
import { isLoggedIn } from "../auth.js";

const BRAND = "Urban Laundry";

// EDIT: your real shop details
const CITY = "Moshi";

const CONTACT = {
  phone: "+91 9309325140",
  whatsapp: "919309325140", // country code + number, digits only
  email: "", // add a real business email to show it on the page; empty hides it
  address: "DMK Stella Commercial Shop No. F1-01, Moshi Pune.",
  hours: "Mon - Sat, 8:00 AM - 8:00 PM",
};

const FEATURES = [
  { icon: Truck, title: "Free Pickup & Delivery", text: "From your doorstep" },
  { icon: Zap, title: "Same-Day Service", text: "For urgent needs" },
  { icon: MessageCircle, title: "WhatsApp Bill", text: "Instant digital receipt" },
  { icon: Wallet, title: "Affordable Rates", text: "Clear item-wise pricing" },
];

const SERVICES = [
  {
    icon: Droplets,
    title: "Wash & Fold",
    text: "Gentle machine wash with quality detergent, dried and neatly folded.",
    img: "/images/wash.jpg",
  },
  {
    icon: Wind,
    title: "Steam Ironing",
    text: "Crisp, wrinkle-free ironing, carefully packed and ready to wear.",
    img: "/images/iron.jpg",
  },
  {
    icon: Sparkles,
    title: "Dry Cleaning",
    text: "Expert care for sarees, suits and other delicate garments.",
    img: "/images/dryclean.jpg",
  },
];

const ABOUT_POINTS = [
  "Washing, drying, ironing and dry cleaning under one roof",
  "Special care for delicate fabrics like silk",
  "Household items too: bedsheets, curtains and more",
  "Item-wise bill with no hidden charges",
];

const STEPS = [
  { icon: Truck, title: "Pickup or Drop", text: "Visit our shop or book a home pickup." },
  { icon: Package, title: "Count & Tag", text: "Every item is counted and tagged with care." },
  { icon: Shirt, title: "Clean & Press", text: "Washed, ironed or dry cleaned as you chose." },
  { icon: MessageCircle, title: "Delivered + Bill", text: "Fresh clothes and your bill on WhatsApp." },
];

export default function Landing() {
  const navigate = useNavigate();
  const loggedIn = isLoggedIn();

  const goLogin = () => navigate(loggedIn ? "/dashboard" : "/login");
  const tel = `tel:${CONTACT.phone.replace(/\s/g, "")}`;
  const wa = `https://wa.me/${CONTACT.whatsapp.replace(/\D/g, "")}`;

  return (
    <div className="landing">
      {/* Top info bar */}
      <div className="landing-topbar">
        <div className="landing-wrap landing-topbar-inner">
          <a href={tel}><Phone size={15} /> {CONTACT.phone}</a>

          {CONTACT.email && (
            <a href={`mailto:${CONTACT.email}`} className="landing-hide-sm">
              <Mail size={15} /> {CONTACT.email}
            </a>
          )}

          <span className="landing-hide-sm"><Clock size={15} /> {CONTACT.hours}</span>
        </div>
      </div>

      {/* Navbar */}
      <header className="landing-nav">
        <div className="landing-wrap landing-nav-inner">
          <a href="#home" className="landing-brand">
            <span className="landing-logo landing-logo-img"><img src="/images/urban-logo.jpeg" alt="Urban Laundry" /></span>
            {BRAND}
          </a>
          <nav className="landing-links">
            <a href="#home">Home</a>
            <a href="#about">About</a>
            <a href="#services">Services</a>
            <a href="#how">How it works</a>
            <a href="#contact">Contact</a>
            <button className="landing-btn landing-btn-outline" onClick={goLogin}>
              {loggedIn ? "Dashboard" : "Admin Login"}
            </button>
          </nav>
        </div>
      </header>

      {/* Hero banner */}
      <section id="home" className="landing-hero">
        <div className="landing-wrap landing-hero-inner">
          <div className="landing-hero-text">
            <span className="landing-pill">Laundry &amp; Dry Cleaning in {CITY}</span>
            <h1>
              Experience <span>premium</span> laundry care
            </h1>
            <p>
              Wash, iron and dry clean for every kind of clothing. We pick up,
              we clean, and we deliver on time.
            </p>
            <div className="landing-actions">
              <a href={tel} className="landing-btn landing-btn-yellow landing-btn-lg">
                <Phone size={18} /> Book a Pickup
              </a>
              <a href="#services" className="landing-btn landing-btn-white-ghost landing-btn-lg">
                Our Services <ArrowRight size={18} />
              </a>
            </div>
          </div>

          <div className="landing-hero-media">
            <div className="landing-hero-photo" />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="landing-features">
        <div className="landing-wrap landing-features-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div className="landing-feature" key={title}>
              <span className="landing-feature-icon"><Icon size={24} /></span>
              <div>
                <strong>{title}</strong>
                <small>{text}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section id="about" className="landing-section">
        <div className="landing-wrap landing-about">
          <div className="landing-about-photo" />
          <div>
            <span className="landing-eyebrow">About us</span>
            <h2 className="landing-title landing-left">
              Comprehensive laundry solutions in {CITY}
            </h2>
            <p className="landing-lead">
              From everyday wear to special fabrics, we handle all kinds of
              laundry with care and precision, and bring it back fresh, clean
              and neatly folded.
            </p>
            <ul className="landing-checks">
              {ABOUT_POINTS.map((p) => (
                <li key={p}>
                  <span><Check size={15} /></span>
                  {p}
                </li>
              ))}
            </ul>
            <a href={tel} className="landing-btn landing-btn-blue landing-btn-lg">
              <Phone size={18} /> Call Us Now
            </a>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="landing-section landing-tint">
        <div className="landing-wrap">
          <span className="landing-eyebrow landing-center">Our Services</span>
          <h2 className="landing-title">Everything your clothes need</h2>
          <p className="landing-sub">
            Simple services, careful handling and clear pricing for every garment.
          </p>
          <div className="landing-cards">
            {SERVICES.map(({ icon: Icon, title, text, img }) => (
              <article className="landing-card" key={title}>
                <div
                  className="landing-card-photo"
                  style={{ backgroundImage: `url(${img})` }}
                >
                  <span className="landing-card-icon"><Icon size={24} /></span>
                </div>
                <div className="landing-card-body">
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <a href={tel} className="landing-card-link">
                    Book now <ArrowRight size={16} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="landing-how">
        <div className="landing-wrap">
          <span className="landing-eyebrow landing-center landing-eyebrow-light">Process</span>
          <h2 className="landing-title landing-title-light">How it works</h2>
          <p className="landing-sub landing-sub-light">
            Four easy steps from dirty to fresh.
          </p>
          <div className="landing-steps">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <div className="landing-step" key={title}>
                <div className="landing-step-icon">
                  <Icon size={28} />
                  <em>{i + 1}</em>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="landing-section">
        <div className="landing-wrap">
          <div className="landing-cta">
            <div>
              <h2>Ready for fresh, clean clothes?</h2>
              <p>Call us or message on WhatsApp. We will take care of the rest.</p>
            </div>
            <div className="landing-actions">
              <a href={tel} className="landing-btn landing-btn-yellow landing-btn-lg">
                <Phone size={18} /> {CONTACT.phone}
              </a>
              <a
                href={wa}
                target="_blank"
                rel="noreferrer"
                className="landing-btn landing-btn-white-ghost landing-btn-lg"
              >
                <MessageCircle size={18} /> WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>



{/* Footer */}
<footer id="contact" className="landing-footer">
  <div className="landing-wrap landing-footer-grid">
    <div>
      <div className="landing-footer-brand">
        <span className="landing-logo landing-logo-img">
          <img src="/images/urban-logo.jpeg" alt="Urban Laundry" />
        </span>
        {BRAND}
      </div>
      <p>Premium laundry and dry cleaning, delivered on time.</p>
    </div>

    <div>
      <h4>Contact</h4>
      <p><Phone size={15} /> {CONTACT.phone}</p>
      {CONTACT.email && <p><Mail size={15} /> {CONTACT.email}</p>}
    </div>

    <div>
      <h4>Visit us</h4>
      <p><MapPin size={15} /> {CONTACT.address}</p>
      <p><Clock size={15} /> {CONTACT.hours}</p>
    </div>
  </div>

  <div className="landing-wrap landing-copy">
    <p>
      © {new Date().getFullYear()} {BRAND}. All rights reserved.
    </p>

    <p className="landing-developed">
      Designed & Developed by <strong>Ezio Infotech</strong>
    </p>
  </div>
</footer>

{/* Floating WhatsApp button */}
<a
  href={wa}
  target="_blank"
  rel="noreferrer"
  className="landing-whatsapp"
  aria-label="Chat on WhatsApp"
>
  <MessageCircle size={30} />
</a>







    </div>
  );
}
