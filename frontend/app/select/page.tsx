'use client';

import Link from 'next/link';

export default function SelectPage() {
  return (
    <div className="select">
      <header className="select-header">
        <div className="brand">
          <span className="brand-mark">◆</span>
          <div>
            <p className="brand-name">JewelAI</p>
            <p className="brand-sub">Jewelry Atelier</p>
          </div>
        </div>
        <Link href="/" className="back-link">
          Back to Intro
        </Link>
      </header>

      <main className="select-main">
        <div className="select-title">
          <p className="eyebrow">Choose your category</p>
          <h1>What do you want to design today?</h1>
          <p>Start with rings or jump into necklaces. Both paths lead to a full 3D studio.</p>
        </div>

        <div className="select-grid">
          <Link href="/studio" className="select-card">
            <div>
              <h2>Rings</h2>
              <p>Build a custom ring with live pricing and multi-view 3D control.</p>
            </div>
            <span className="card-cta">Enter Ring Studio</span>
          </Link>

          <Link href="/necklace" className="select-card">
            <div>
              <h2>Necklace</h2>
              <p>Design a pendant silhouette, metal chain, and gemstone settings.</p>
            </div>
            <span className="card-cta">Go To Necklace Studio</span>
          </Link>
        </div>
      </main>

      <style jsx>{`
        .select {
          min-height: 100vh;
          background: radial-gradient(circle at 20% 20%, rgba(255, 236, 210, 0.4), transparent 55%),
            radial-gradient(circle at 80% 30%, rgba(20, 40, 60, 0.85), rgba(5, 10, 20, 0.95) 55%),
            #05080f;
          color: #f8f2e7;
          padding: 28px 64px 80px;
        }

        .select-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid rgba(249, 230, 190, 0.15);
          padding-bottom: 20px;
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

        .back-link {
          color: rgba(245, 210, 124, 0.9);
          text-decoration: none;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 2px;
        }

        .select-main {
          margin-top: 70px;
          display: grid;
          gap: 36px;
        }

        .select-title h1 {
          font-family: 'Cormorant Garamond', serif;
          font-size: clamp(30px, 4vw, 48px);
          margin-bottom: 12px;
        }

        .select-title p {
          color: rgba(255, 242, 215, 0.7);
          max-width: 520px;
          line-height: 1.7;
        }

        .eyebrow {
          text-transform: uppercase;
          letter-spacing: 3px;
          font-size: 12px;
          color: #f5d27c;
          margin-bottom: 12px;
        }

        .select-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 22px;
        }

        .select-card {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 28px;
          border-radius: 20px;
          background: rgba(9, 12, 20, 0.7);
          border: 1px solid rgba(245, 210, 124, 0.18);
          text-decoration: none;
          color: inherit;
          min-height: 220px;
          transition: transform 0.2s ease, box-shadow 0.2s ease, border 0.2s ease;
        }

        .select-card h2 {
          font-family: 'Cormorant Garamond', serif;
          font-size: 24px;
          margin-bottom: 12px;
        }

        .select-card p {
          color: rgba(255, 242, 215, 0.7);
          line-height: 1.6;
        }

        .card-cta {
          margin-top: 24px;
          display: inline-flex;
          padding: 10px 18px;
          border-radius: 999px;
          border: 1px solid rgba(245, 210, 124, 0.5);
          color: rgba(245, 210, 124, 0.95);
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 2px;
        }

        .select-card:hover {
          transform: translateY(-6px);
          border-color: rgba(245, 210, 124, 0.45);
          box-shadow: 0 18px 36px rgba(0, 0, 0, 0.4);
        }

        @media (max-width: 900px) {
          .select {
            padding: 24px 28px 60px;
          }

          .select-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
