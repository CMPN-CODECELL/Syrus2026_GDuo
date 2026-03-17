'use client';

import Link from 'next/link';

export default function NecklacePage() {
  return (
    <div className="necklace">
      <div className="panel">
        <p className="eyebrow">Necklace Studio</p>
        <h1>Necklace design is coming next.</h1>
        <p>
          We are building the necklace experience now. You can still explore the ring studio or
          return to the category selector.
        </p>
        <div className="actions">
          <Link href="/select" className="secondary-btn">
            Back to Categories
          </Link>
          <Link href="/studio" className="primary-btn">
            Go to Ring Studio
          </Link>
        </div>
      </div>

      <style jsx>{`
        .necklace {
          min-height: 100vh;
          display: grid;
          place-items: center;
          padding: 40px;
          background: radial-gradient(circle at 30% 20%, rgba(255, 236, 210, 0.35), transparent 60%),
            radial-gradient(circle at 80% 30%, rgba(20, 40, 60, 0.85), rgba(5, 10, 20, 0.95) 55%),
            #05080f;
          color: #f8f2e7;
        }

        .panel {
          max-width: 560px;
          padding: 42px;
          border-radius: 24px;
          border: 1px solid rgba(245, 210, 124, 0.2);
          background: rgba(9, 12, 20, 0.75);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
        }

        .eyebrow {
          text-transform: uppercase;
          letter-spacing: 3px;
          font-size: 12px;
          color: #f5d27c;
          margin-bottom: 16px;
        }

        h1 {
          font-family: 'Cormorant Garamond', serif;
          font-size: clamp(28px, 3.5vw, 40px);
          margin-bottom: 14px;
        }

        p {
          color: rgba(255, 242, 215, 0.7);
          line-height: 1.7;
        }

        .actions {
          display: flex;
          gap: 14px;
          margin-top: 26px;
          flex-wrap: wrap;
        }

        .primary-btn,
        .secondary-btn {
          padding: 10px 22px;
          border-radius: 999px;
          text-decoration: none;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .primary-btn {
          background: linear-gradient(120deg, #f0d08b, #b9831c);
          color: #1f1408;
        }

        .secondary-btn {
          border: 1px solid rgba(245, 210, 124, 0.4);
          color: rgba(245, 210, 124, 0.95);
        }
      `}</style>
    </div>
  );
}
