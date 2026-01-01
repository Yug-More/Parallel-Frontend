// src/pages/LandingPage.jsx
import { useState, useEffect, useMemo } from "react";
import "./LandingPage.css";

import yugImg from "../assets/yug-parallel.png";
import seanImg from "../assets/sean-parallel.png";
import severinImg from "../assets/severin-parallel.png";
import nayabImg from "../assets/nayab-parallel.png";
import logoImg from "../assets/parallel-logo.png";
import MissionGlobeChat from "../components/MissionGlobeChat";
import linkedinIcon from "../../linkedin.png";

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth" });
}

export default function LandingPage() {
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cCompany, setCCompany] = useState("");
  const [cMessage, setCMessage] = useState("");

  /* ======================================================
     🔥 ADVANCED TYPING ANIMATION — LONG PHRASE LIST
  ====================================================== */
  const phrases = useMemo(
    () => [
      "AI boosts clarity",
      "AI accelerates teamwork",
      "Parallel simplifies work",
      "Parallel enhances focus",
      "Parallel unifies workflow",
      "AI removes friction",
      "Teams move faster",
      "Parallel amplifies output",
      "AI sharpens execution",
      "Clarity powers progress",
      "Parallel aligns teams",
      "AI automates context",
      "Work becomes effortless",
      "Everything stays in sync",
      "Parallel boosts momentum",
      "AI strengthens decisions",
      "Parallel reduces meetings",
      "Parallel brings awareness",
      "Alignment drives speed",
      "Parallel powers productivity"
    ],
    []
  );

  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const current = phrases[index % phrases.length];
    const speed = isDeleting ? 50 : 90;

    const t = setTimeout(() => {
      setText((prev) =>
        isDeleting
          ? current.substring(0, prev.length - 1)
          : current.substring(0, prev.length + 1)
      );

      if (!isDeleting && text === current) {
        setTimeout(() => setIsDeleting(true), 1000);
      }
      if (isDeleting && text === "") {
        setIsDeleting(false);
        setIndex((prev) => prev + 1);
      }
    }, speed);

    return () => clearTimeout(t);
  }, [text, isDeleting, index, phrases]);

  /* ======================================================
     EMAIL HANDLER
  ====================================================== */
  const handleRequestAccessSubmit = (e) => {
    e.preventDefault();

    const subject = encodeURIComponent("Parallel AI – Early access request");
    const bodyLines = [
      `Name: ${cName}`,
      `Email: ${cEmail}`,
      `Company / Team: ${cCompany}`,
      "",
      "What are you hoping Parallel helps with?",
      cMessage || "(not provided)",
    ];
    const body = encodeURIComponent(bodyLines.join("\n"));

    window.location.href = `mailto:founder@parallelos.ai?subject=${subject}&body=${body}`;
  };

  return (
    <>
      {/* NAVBAR */}
      <header className="navbar">
        <div className="logo">
          <img src={logoImg} className="nav-logo" alt="Parallel Logo" />
        </div>

        <nav className="nav-links">
          <button type="button" onClick={() => scrollToSection("mission")}>Mission</button>
          <button type="button" onClick={() => scrollToSection("product")}>Product</button>
          <button type="button" onClick={() => scrollToSection("team")}>Team</button>
          <a href="/app" className="nav-cta">Launch App</a>
        </nav>
      </header>

      {/* HERO */}
      <section className="hero">
        <div className="hero-inner">
          <h1>
            The Future of Team Intelligence
            <br />
            Built for Real-Time Collaboration
          </h1>

          {/* ⭐ NEW TYPING ANIMATION */}
          <p className="hero-typing">
            {text}
            <span className="cursor">|</span>
          </p>

          <p className="hero-subtitle">
            Parallel AI gives teams a shared awareness layer by streaming each
            teammate’s AI workflow in real time — enabling unmatched speed and
            alignment.
          </p>

          <div className="hero-actions">
            <button className="btn-primary" onClick={() => scrollToSection("request-access")}>
              Request Access
            </button>
            <button className="btn-secondary" onClick={() => scrollToSection("product")}>
              See Features
            </button>
          </div>
        </div>
      </section>

      {/* MISSION + PRODUCT */}
      <section className="section mission-product" id="mission">
        <div className="mission-product-left" id="product">
          <h2>What We Built</h2>
          <div className="product-grid">
            <div className="product-card">
              <h3>One Agent Per Teammate</h3>
              <p>Each person gets a representative agent that tracks their work.</p>
            </div>
            <div className="product-card">
              <h3>Live Awareness Layer</h3>
              <p>See real-time updates across tools in one unified place.</p>
            </div>
            <div className="product-card">
              <h3>Manager-Ready Briefings</h3>
              <p>AI-generated briefs so leaders stay aligned effortlessly.</p>
            </div>
            <div className="product-card">
              <h3>Unified Awareness</h3>
              <p>Your entire team stays in sync — instantly.</p>
            </div>
          </div>

        </div>

        <div className="mission-product-right">
          <MissionGlobeChat />
        </div>
      </section>

      {/* TEAM */}
      <section className="section" id="team">
        <h2>Meet the Team</h2>

        <div className="team-grid">
          <div className="team-card">
            <img src={seanImg} className="team-img" alt="Sean" />
            <h3>Sean Aminov</h3>
            <a
              href="https://www.linkedin.com/in/sean-aminov/"
              target="_blank"
              className="team-link"
              aria-label="Sean LinkedIn"
            >
              <img src={linkedinIcon} alt="LinkedIn" className="team-link-icon" />
            </a>
          </div>

          <div className="team-card">
            <img src={nayabImg} className="team-img" alt="Nayab" />
            <h3>Nayab Hossain</h3>
            <a
              href="https://www.linkedin.com/in/nayabhossain/"
              target="_blank"
              className="team-link"
              aria-label="Nayab LinkedIn"
            >
              <img src={linkedinIcon} alt="LinkedIn" className="team-link-icon" />
            </a>
          </div>

          <div className="team-card">
            <img src={yugImg} className="team-img" alt="Yug" />
            <h3>Yug More</h3>
            <a
              href="https://www.linkedin.com/in/yugmore13/"
              target="_blank"
              className="team-link"
              aria-label="Yug LinkedIn"
            >
              <img src={linkedinIcon} alt="LinkedIn" className="team-link-icon" />
            </a>
          </div>

          <div className="team-card">
            <img src={severinImg} className="team-img" alt="Severin" />
            <h3>Severin Spagnola</h3>
            <a
              href="https://www.linkedin.com/in/severin-spagnola-698a39396/"
              target="_blank"
              className="team-link"
              aria-label="Severin LinkedIn"
            >
              <img src={linkedinIcon} alt="LinkedIn" className="team-link-icon" />
            </a>
          </div>
        </div>
      </section>

      <section className="section" id="pricing">
        <h2>Pilot Pricing</h2>
        <div className="pricing-simple">
          <div className="price-card">
            <h3>Founding Member</h3>
            <p className="price">$10,000/year</p>
            <p>10-50 person teams</p>
            <p>All features included</p>
            <p className="highlight">Price locked forever</p>
            <button onClick={() => scrollToSection("request-access")}>
              Request Access
            </button>
          </div>
        </div>
        <p className="pricing-note">
          Limited to 10 pilot companies. Regular pricing will be $15k-25k/year.
        </p>
      </section> 
      {/* aa */}

      {/* REQUEST ACCESS */}
      <section className="section request-access" id="request-access">
        <h2>Request Early Access</h2>
        <p className="request-access-subtitle">
          Tell us a bit about your team and we’ll reach out.
        </p>

        <form className="request-form" onSubmit={handleRequestAccessSubmit}>
          <div className="request-row">
            <input
              className="auth-input"
              type="text"
              placeholder="Your name"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              required
            />
            <input
              className="auth-input"
              type="email"
              placeholder="Work email"
              value={cEmail}
              onChange={(e) => setCEmail(e.target.value)}
              required
            />
          </div>

          <input
            className="auth-input"
            type="text"
            placeholder="Company / team (optional)"
            value={cCompany}
            onChange={(e) => setCCompany(e.target.value)}
          />

          <textarea
            className="auth-input request-message"
            placeholder="What problems do you want Parallel to solve?"
            value={cMessage}
            onChange={(e) => setCMessage(e.target.value)}
          />

          <button type="submit" className="btn-primary">
            Email Founder
          </button>
        </form>

        <p className="request-note">
          Prefer direct email?{" "}
          <a href="mailto:founder@parallelos.ai">founder@parallelos.ai</a>
        </p>
      </section>

      {/* FOOTER */}
      <footer>
        <p>© 2025 Parallel AI • Built with clarity & purpose.</p>
      </footer>
    </>
  );
}
