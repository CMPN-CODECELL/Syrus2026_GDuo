'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

const FEATURES = [
  {
    title: '2D to 3D Conversion',
    body: 'Upload a flat image and watch it become a multi-angle ring you can spin, zoom, and inspect.',
  },
  {
    title: 'Live Customisation',
    body: 'Adjust diamond size, gemstone color, and metal profile while pricing updates in real time.',
  },
  {
    title: 'AR Try-On',
    body: 'Preview the ring on your own hand for true-to-life scale and shine.',
  },
];

const ABOUT = [
  {
    label: 'AI Craft',
    detail: 'Generative design trained on atelier-grade proportions.',
  },
  {
    label: 'Studio Controls',
    detail: 'Metal, gem, and profile tools tuned for precision.',
  },
  {
    label: 'Photoreal Render',
    detail: 'Cinematic lighting with clean, showroom-ready output.',
  },
  {
    label: 'Try-On Ready',
    detail: 'AR previews that mimic real-world reflections.',
  },
];

export default function LandingPage() {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;

    const updateScrollVar = () => {
      root.style.setProperty('--scrollY', `${root.scrollTop}px`);
    };

    updateScrollVar();
    root.addEventListener('scroll', updateScrollVar, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.2 }
    );

    root.querySelectorAll('[data-reveal]').forEach((el) => observer.observe(el));

    return () => {
      root.removeEventListener('scroll', updateScrollVar);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={scrollRef} className="landing">
      <header className="nav">
        <div className="brand">
          <span className="brand-mark">◆</span>
          <div>
            <p className="brand-name">JewelAI</p>
            <p className="brand-sub">Jewelry Atelier</p>
          </div>
        </div>
        <nav className="nav-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <Link href="/select" className="nav-cta">
            Start Now
          </Link>
        </nav>
      </header>

      <section className="hero" id="top">
        <div className="hero-glow" />
        <div className="hero-content" data-reveal>
          <p className="eyebrow">AI-Powered Jewelry Customization</p>
          <h1>Craft rings that feel couture, spin them in 3D, and preview the shine on your own hand.</h1>
          <p className="hero-body">
            Convert 2D references into cinematic 3D models. Customize stones, metals, and profiles while
            price updates live.
          </p>
          <div className="hero-actions">
            <Link href="/select" className="primary-btn">
              Start Now
            </Link>
          </div>
          <div className="hero-meta">
            <div>
              <p className="meta-label">3D Views</p>
              <p className="meta-value">360 degree orbit + macro zoom</p>
            </div>
            <div>
              <p className="meta-label">Price Sync</p>
              <p className="meta-value">Updates as you change materials</p>
            </div>
          </div>
        </div>
        <div className="hero-ring" data-reveal>
          <div className="ring-orbit" />
          <div className="ring-core">
            <div className="ring-tilt">
              <svg viewBox="0 0 240 240" aria-hidden="true">
              <defs>
                <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F7D58B" />
                  <stop offset="45%" stopColor="#C9991E" />
                  <stop offset="100%" stopColor="#8B5A05" />
                </linearGradient>
                <linearGradient id="goldRim" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#FCE7B4" />
                  <stop offset="60%" stopColor="#D1A44B" />
                  <stop offset="100%" stopColor="#7A4A02" />
                </linearGradient>
                <radialGradient id="spark" cx="50%" cy="40%" r="50%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
                  <stop offset="60%" stopColor="#FFE9B6" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#C9991E" stopOpacity="0" />
                </radialGradient>
                <filter id="softShadow" x="-40%" y="-40%" width="180%" height="180%">
                  <feDropShadow dx="0" dy="16" stdDeviation="14" floodColor="#050505" floodOpacity="0.45" />
                </filter>
              </defs>
              <ellipse cx="120" cy="130" rx="72" ry="35" fill="none" stroke="url(#gold)" strokeWidth="22" filter="url(#softShadow)" />
              <ellipse cx="120" cy="130" rx="64" ry="29" fill="none" stroke="url(#goldRim)" strokeWidth="6" opacity="0.8" />
              <ellipse cx="120" cy="130" rx="58" ry="24" fill="none" stroke="#FBE9B7" strokeWidth="2" opacity="0.65" />
              <circle cx="120" cy="70" r="34" fill="url(#spark)" />
              <circle cx="120" cy="70" r="18" fill="#FDF7EE" stroke="#E7C06A" strokeWidth="4" />
              <circle cx="120" cy="70" r="8" fill="#FFFFFF" />
              </svg>
            </div>
          </div>
          <div className="ring-shadow" />
          <div className="ring-caption">
            <p>Interactive 3D ring preview</p>
            <span>Scroll to rotate</span>
          </div>
        </div>
      </section>

      <section className="feature-strip" id="features">
        <div className="feature-heading" data-reveal>
          <h2>From reference image to showroom-ready ring in minutes.</h2>
          <p>Every adjustment is visual and measurable so you can design with confidence.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((item) => (
            <div className="feature-card" key={item.title} data-reveal>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="about" id="about">
        <div className="about-panel" data-reveal>
          <div className="about-header">
            <h2>About JewelAI</h2>
            <p>
              We blend generative design with artisan craftsmanship. The studio lets you explore
              metals, gems, and profiles while a pricing engine stays synced to every choice.
            </p>
          </div>
          <div className="about-grid">
            {ABOUT.map((item) => (
              <div key={item.label} className="about-item">
                <p className="about-label">{item.label}</p>
                <p className="about-detail">{item.detail}</p>
              </div>
            ))}
          </div>
          <Link href="/select" className="secondary-btn">
            Explore The Studio
          </Link>
        </div>
      </section>

      <section className="tryon" id="tryon">
        <div className="tryon-content" data-reveal>
          <h2>Live Try-On for real-world confidence.</h2>
          <p>
            Turn on your camera and align the ring to your finger for true scale and lighting.
            Show multiple angles to compare stones, metals, and profiles instantly.
          </p>
          <div className="tryon-tags">
            <span>Hand tracking</span>
            <span>Metal reflections</span>
            <span>Photo capture</span>
          </div>
        </div>
        <div className="tryon-frame" data-reveal>
          <div className="tryon-screen">
            <div className="scan-line" />
            <p>AR Try-On Preview</p>
          </div>
        </div>
      </section>

      <section className="closing" data-reveal>
        <div>
          <h2>Ready to sculpt your ring?</h2>
          <p>Enter the studio and start building your bespoke piece in 3D.</p>
        </div>
        <Link href="/select" className="primary-btn">
          Start Now
        </Link>
      </section>

      <style jsx>{`
        .landing {
          height: 100vh;
          overflow-y: auto;
          background: radial-gradient(circle at 20% 20%, rgba(255, 236, 210, 0.7), transparent 55%),
            radial-gradient(circle at 80% 30%, rgba(20, 40, 60, 0.85), rgba(5, 10, 20, 0.95) 55%),
            #05080f;
          color: #f8f2e7;
          position: relative;
          scroll-behavior: smooth;
        }

        .nav {
          position: sticky;
          top: 0;
          z-index: 20;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 24px 64px;
          background: rgba(4, 6, 12, 0.75);
          backdrop-filter: blur(10px);
          border-bottom: 1px solid rgba(249, 230, 190, 0.15);
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .brand-mark {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: linear-gradient(135deg, #f5d27c, #a76a08);
          color: #1b1207;
          font-size: 16px;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
        }

        .brand-name {
          font-family: 'Cormorant Garamond', serif;
          font-size: 22px;
          letter-spacing: 0.4px;
          margin-bottom: 2px;
        }

        .brand-sub {
          text-transform: uppercase;
          letter-spacing: 4px;
          font-size: 10px;
          color: rgba(255, 242, 215, 0.6);
        }

        .nav-links {
          display: flex;
          align-items: center;
          gap: 20px;
          font-size: 13px;
          text-transform: uppercase;
          letter-spacing: 1.6px;
        }

        .nav-links a {
          color: rgba(255, 242, 215, 0.7);
          text-decoration: none;
          transition: color 0.2s ease;
        }

        .nav-links a:hover {
          color: #f5d27c;
        }

        .nav-cta {
          padding: 10px 22px;
          border-radius: 999px;
          background: linear-gradient(120deg, #f0d08b, #b9831c);
          color: #1f1408;
          font-weight: 600;
          text-decoration: none;
          box-shadow: 0 8px 18px rgba(15, 8, 2, 0.35);
        }

        .hero {
          display: grid;
          grid-template-columns: minmax(280px, 1fr) minmax(280px, 1fr);
          gap: 60px;
          align-items: center;
          padding: 90px 64px 120px;
          position: relative;
        }

        .hero-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at 60% 40%, rgba(240, 206, 132, 0.2), transparent 60%);
          pointer-events: none;
        }

        .hero-content h1 {
          font-family: 'Cormorant Garamond', serif;
          font-size: clamp(36px, 4vw, 58px);
          line-height: 1.05;
          margin-bottom: 20px;
        }

        .eyebrow {
          text-transform: uppercase;
          letter-spacing: 3px;
          font-size: 12px;
          color: #f5d27c;
          margin-bottom: 18px;
        }

        .hero-body {
          color: rgba(252, 242, 224, 0.75);
          font-size: 16px;
          line-height: 1.7;
          max-width: 520px;
        }

        .hero-actions {
          display: flex;
          gap: 16px;
          margin-top: 28px;
        }

        .primary-btn,
        .secondary-btn {
          padding: 12px 26px;
          border-radius: 999px;
          background: linear-gradient(120deg, #f0d08b, #b9831c);
          color: #1f1408;
          text-decoration: none;
          font-weight: 600;
          border: none;
          cursor: pointer;
          box-shadow: 0 10px 24px rgba(10, 7, 2, 0.4);
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .secondary-btn {
          background: transparent;
          color: #f5d27c;
          border: 1px solid rgba(245, 210, 124, 0.4);
          box-shadow: none;
          margin-top: 28px;
        }

        .ghost-btn {
          padding: 12px 26px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.05);
          color: rgba(252, 242, 224, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.2);
          cursor: pointer;
        }

        .hero-meta {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
          margin-top: 32px;
        }

        .meta-label {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 2px;
          color: rgba(255, 242, 215, 0.6);
        }

        .meta-value {
          font-size: 14px;
          color: rgba(255, 242, 215, 0.9);
          margin-top: 6px;
        }

        .hero-ring {
          position: relative;
          display: grid;
          place-items: center;
          padding: 40px;
        }

        .ring-core {
          width: min(360px, 70vw);
          aspect-ratio: 1;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: radial-gradient(circle at 30% 30%, rgba(255, 230, 190, 0.2), transparent 60%);
          transform-style: preserve-3d;
          animation: float 6s ease-in-out infinite;
          position: relative;
          box-shadow: inset 0 0 35px rgba(255, 233, 182, 0.12), 0 30px 70px rgba(0, 0, 0, 0.45);
        }

        .ring-core::after {
          content: '';
          position: absolute;
          inset: 8%;
          border-radius: 50%;
          background: radial-gradient(circle at 30% 20%, rgba(255, 255, 255, 0.18), transparent 60%);
          pointer-events: none;
        }

        .ring-tilt {
          width: 100%;
          height: 100%;
          display: grid;
          place-items: center;
          transform: rotateX(calc(var(--scrollY, 0px) * 0.04deg))
            rotateZ(calc(var(--scrollY, 0px) * -0.02deg));
          transition: transform 0.2s ease-out;
          perspective: 800px;
          position: relative;
          z-index: 1;
        }

        .ring-core svg {
          width: 68%;
          height: 68%;
          filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.45));
          animation: spin 14s linear infinite;
          transform-style: preserve-3d;
        }

        .ring-orbit {
          position: absolute;
          inset: 12% 8% 12% 8%;
          border-radius: 50%;
          border: 1px solid rgba(245, 210, 124, 0.25);
          box-shadow: 0 0 45px rgba(245, 210, 124, 0.15);
          animation: orbit 18s linear infinite;
        }

        .ring-shadow {
          position: absolute;
          bottom: 24px;
          width: 60%;
          height: 18px;
          background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.45), transparent 70%);
          filter: blur(8px);
        }

        .ring-caption {
          position: absolute;
          bottom: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 2px;
          color: rgba(255, 242, 215, 0.65);
        }

        .ring-caption span {
          font-size: 10px;
          letter-spacing: 3px;
        }

        .feature-strip {
          padding: 90px 64px 120px;
          background: radial-gradient(circle at top, rgba(255, 237, 200, 0.15), transparent 70%);
        }

        .feature-heading h2 {
          font-family: 'Cormorant Garamond', serif;
          font-size: clamp(28px, 3vw, 40px);
          margin-bottom: 16px;
        }

        .feature-heading p {
          color: rgba(255, 242, 215, 0.7);
          max-width: 520px;
        }

        .feature-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 22px;
          margin-top: 40px;
        }

        .feature-card {
          padding: 26px;
          border-radius: 18px;
          background: rgba(9, 12, 20, 0.6);
          border: 1px solid rgba(245, 210, 124, 0.15);
          box-shadow: 0 16px 32px rgba(0, 0, 0, 0.35);
        }

        .feature-card h3 {
          font-family: 'Cormorant Garamond', serif;
          font-size: 20px;
          margin-bottom: 12px;
        }

        .feature-card p {
          color: rgba(255, 242, 215, 0.7);
          line-height: 1.6;
          font-size: 14px;
        }

        .about {
          padding: 0 64px 120px;
        }

        .about-panel {
          background: rgba(9, 12, 20, 0.7);
          border: 1px solid rgba(245, 210, 124, 0.2);
          border-radius: 24px;
          padding: 48px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
        }

        .about-header h2 {
          font-family: 'Cormorant Garamond', serif;
          font-size: 34px;
          margin-bottom: 12px;
        }

        .about-header p {
          color: rgba(255, 242, 215, 0.7);
          max-width: 620px;
          line-height: 1.7;
        }

        .about-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px 30px;
          margin-top: 32px;
        }

        .about-item {
          padding: 18px 20px;
          border-radius: 16px;
          border: 1px solid rgba(245, 210, 124, 0.18);
          background: rgba(255, 255, 255, 0.03);
        }

        .about-label {
          text-transform: uppercase;
          letter-spacing: 2px;
          font-size: 11px;
          color: rgba(245, 210, 124, 0.8);
        }

        .about-detail {
          margin-top: 8px;
          color: rgba(255, 242, 215, 0.75);
          font-size: 14px;
        }

        .tryon {
          padding: 0 64px 120px;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 40px;
          align-items: center;
        }

        .tryon-content h2 {
          font-family: 'Cormorant Garamond', serif;
          font-size: clamp(28px, 3vw, 40px);
          margin-bottom: 16px;
        }

        .tryon-content p {
          color: rgba(255, 242, 215, 0.7);
          line-height: 1.7;
        }

        .tryon-tags {
          display: flex;
          gap: 12px;
          margin-top: 24px;
          flex-wrap: wrap;
        }

        .tryon-tags span {
          padding: 8px 14px;
          border-radius: 999px;
          border: 1px solid rgba(245, 210, 124, 0.4);
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 2px;
          color: rgba(245, 210, 124, 0.9);
        }

        .tryon-frame {
          display: grid;
          place-items: center;
        }

        .tryon-screen {
          width: min(360px, 70vw);
          aspect-ratio: 9 / 16;
          border-radius: 28px;
          border: 1px solid rgba(245, 210, 124, 0.25);
          background: linear-gradient(160deg, rgba(9, 12, 20, 0.9), rgba(22, 28, 40, 0.95));
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
          display: grid;
          place-items: center;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 2px;
          position: relative;
          overflow: hidden;
        }

        .scan-line {
          position: absolute;
          width: 110%;
          height: 120px;
          background: linear-gradient(180deg, transparent, rgba(245, 210, 124, 0.2), transparent);
          animation: scan 4.5s linear infinite;
        }

        .closing {
          margin: 0 64px 120px;
          padding: 40px 48px;
          background: rgba(9, 12, 20, 0.8);
          border-radius: 22px;
          border: 1px solid rgba(245, 210, 124, 0.2);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }

        [data-reveal] {
          opacity: 0;
          transform: translateY(30px);
          transition: all 0.8s ease;
        }

        [data-reveal].is-visible {
          opacity: 1;
          transform: translateY(0);
        }

        @keyframes spin {
          from {
            transform: rotateY(0deg) rotateZ(0deg);
          }
          to {
            transform: rotateY(360deg) rotateZ(20deg);
          }
        }

        @keyframes orbit {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes float {
          0%,
          100% {
            transform: translateY(0px) scale(1);
          }
          50% {
            transform: translateY(-14px) scale(1.02);
          }
        }

        @keyframes scan {
          0% {
            transform: translateY(-140%);
          }
          100% {
            transform: translateY(220%);
          }
        }

        @media (max-width: 980px) {
          .nav {
            padding: 18px 28px;
          }

          .nav-links {
            display: none;
          }

          .hero {
            grid-template-columns: 1fr;
            padding: 70px 28px 90px;
          }

          .feature-strip,
          .about,
          .tryon,
          .closing {
            padding-left: 28px;
            padding-right: 28px;
          }

          .feature-grid {
            grid-template-columns: 1fr;
          }

          .about-grid {
            grid-template-columns: 1fr;
          }

          .tryon {
            grid-template-columns: 1fr;
          }

          .closing {
            flex-direction: column;
            align-items: flex-start;
          }
        }
      `}</style>
    </div>
  );
}
