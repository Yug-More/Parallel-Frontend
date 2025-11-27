// src/pages/LandingPage.jsx
import "./LandingPage.css";

import yugImg from "../assets/yug-parallel.png";
import seanImg from "../assets/sean-parallel.png";
import severinImg from "../assets/severin-parallel.png";
import nayabImg from "../assets/nayab-parallel.png";

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth" });
}

export default function LandingPage() {
  const handleRequestAccess = () => {
    window.location.href =
      "mailto:founders@parallelos.ai?subject=Parallel%20AI%20demo%20request&body=Hi%20Parallel%20team%2C%0D%0A%0D%0AWe%27d%20love%20to%20see%20a%20demo%20of%20Parallel%20AI.%0D%0A%0D%0A-%20";
  };

  return (
    <>
      {/* NAVBAR */}
      <header className="navbar">
        <div className="logo">
          Parallel <span>AI</span>
        </div>
        <nav className="nav-links">
          <a href="#mission">Mission</a>
          <a href="#product">Product</a>
          <a href="#team">Team</a>
          <a href="/app" className="nav-cta">
            Launch App
          </a>
        </nav>
      </header>

      {/* HERO */}
      <section className="hero">
        <h1>
          The Future of Team Intelligence
          <br />
          Built for Real-Time Collaboration
        </h1>
        <p>
          Parallel AI gives teams a shared awareness layer by streaming each
          teammate’s AI workflow in real time — enabling unmatched speed and
          alignment.
        </p>

        <div className="hero-buttons">
          <button
            className="btn-primary"
            onClick={() => scrollToSection("mission")}
          >
            Learn More
          </button>
          <button
            className="btn-secondary"
            onClick={() => scrollToSection("product")}
          >
            See Features
          </button>
          <button className="btn-outline" onClick={handleRequestAccess}>
            Request Access
          </button>
        </div>
      </section>

      {/* MISSION */}
      <section className="section" id="mission">
        <h2>Our Mission</h2>
        <p>
          To redefine teamwork by giving every person instant visibility into
          what the entire team is doing. When awareness becomes automatic —
          productivity skyrockets.
        </p>

        <div className="mission-3d">
          <div className="sphere" />
        </div>
      </section>

      {/* PRODUCT */}
      <section className="section" id="product">
        <h2>What We Built</h2>
        <p>
          Parallel AI connects multiple AI sessions into a unified, synchronized
          dashboard — enabling real-time collaboration.
        </p>

        <div className="product-grid">
          <div className="product-card">
            <h3>Live AI Streams</h3>
            <p>See each teammate’s AI screen as it updates.</p>
          </div>

          <div className="product-card">
            <h3>Instant Sync</h3>
            <p>Everyone sees the same info at the same moment.</p>
          </div>

          <div className="product-card">
            <h3>Team Summary Engine</h3>
            <p>Ask: “What did Severin last generate?”</p>
          </div>

          <div className="product-card">
            <h3>Unified Awareness</h3>
            <p>Teams know everything happening — instantly.</p>
          </div>
        </div>
      </section>

      {/* TEAM */}
      <section className="section" id="team">
        <h2>Meet the Team</h2>

        <div className="team-grid">
          <div className="team-card">
            <img src={yugImg} className="team-img" alt="Yug" />
            <h3>Yug</h3>
            <p>Frontend Lead · Product Vision</p>
          </div>

          <div className="team-card">
            <img src={seanImg} className="team-img" alt="Sean" />
            <h3>Sean</h3>
            <p>Backend Systems · Architecture</p>
          </div>

          <div className="team-card">
            <img src={severinImg} className="team-img" alt="Severin" />
            <h3>Severin</h3>
            <p>Data Flow · Infrastructure</p>
          </div>

          <div className="team-card">
            <img src={nayabImg} className="team-img" alt="Nayab" />
            <h3>Nayab</h3>
            <p>Coordinator · AI Integrations</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-section">
        <h2>We&apos;re Just Getting Started</h2>
        <p>Parallel AI is evolving fast — and we're building the future together.</p>
        <button
          className="btn-primary"
          onClick={() => scrollToSection("mission")}
        >
          Explore More
        </button>
      </section>

      {/* FOOTER */}
      <footer>
        <p>© 2025 Parallel AI • Built with clarity &amp; purpose.</p>
      </footer>
    </>
  );
}
