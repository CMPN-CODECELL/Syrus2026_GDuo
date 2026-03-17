'use client';

// app/necklace/page.tsx  (or wherever your /necklace route lives)

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useNecklaceStore, NecklaceConfig } from '@/store/necklaceStore';
import { NecklaceViewer3D } from '@/components/necklace/NecklaceViewer3D';
import { analyzeNecklaceImage } from '@/services/necklaceAnalysisService';

// ── Option sets ──────────────────────────────────────────────────────────────
const CHAIN_TYPES: { value: NecklaceConfig['chainType']; label: string }[] = [
  { value: 'cable',  label: 'Cable' },
  { value: 'rope',   label: 'Rope' },
  { value: 'box',    label: 'Box' },
  { value: 'figaro', label: 'Figaro' },
  { value: 'snake',  label: 'Snake' },
];

const METALS: { value: NecklaceConfig['metal']; color: string; label: string }[] = [
  { value: 'gold',       color: '#FFD700', label: 'Yellow Gold' },
  { value: 'white-gold', color: '#E8E8E8', label: 'White Gold' },
  { value: 'rose-gold',  color: '#B76E79', label: 'Rose Gold' },
  { value: 'silver',     color: '#C0C0C0', label: 'Silver' },
  { value: 'platinum',   color: '#E5E4E2', label: 'Platinum' },
];

const GEMSTONES: { value: NecklaceConfig['pendantGemstone']; color: string; label: string }[] = [
  { value: 'diamond',  color: '#F0F8FF', label: 'Diamond' },
  { value: 'ruby',     color: '#9B2335', label: 'Ruby' },
  { value: 'sapphire', color: '#0F52BA', label: 'Sapphire' },
  { value: 'emerald',  color: '#50C878', label: 'Emerald' },
  { value: 'amethyst', color: '#9966CC', label: 'Amethyst' },
  { value: 'topaz',    color: '#FFC87C', label: 'Topaz' },
  { value: 'pearl',    color: '#F5F0E8', label: 'Pearl' },
  { value: 'none',     color: '#555',    label: 'No Stone' },
];

const LENGTHS: { value: NecklaceConfig['chainLength']; label: string; inch: string }[] = [
  { value: 'choker',   label: 'Choker',   inch: '14–16"' },
  { value: 'princess', label: 'Princess', inch: '17–19"' },
  { value: 'matinee',  label: 'Matinee',  inch: '20–24"' },
  { value: 'opera',    label: 'Opera',    inch: '28–36"' },
];

const SIZES: { value: NecklaceConfig['pendantSize']; label: string }[] = [
  { value: 'small',  label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large',  label: 'Large' },
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function NecklaceStudioPage() {
  const {
    config, setConfig,
    uploadedImageUrl, setUploadedImageUrl,
    analysis, setAnalysis,
    isAnalyzing, setIsAnalyzing,
  } = useNecklaceStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'chain' | 'metal' | 'gem' | 'size'>('metal');
  const [dragOver, setDragOver] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // ── Handle image upload & auto-analyze ──────────────────────────────────
  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) return;

    // Show preview immediately
    const reader = new FileReader();
    reader.onload = (e) => setUploadedImageUrl(e.target?.result as string);
    reader.readAsDataURL(file);

    // Convert to base64 and analyze
    const toBase64 = (f: File): Promise<string> =>
      new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res((r.result as string).split(',')[1]);
        r.onerror = rej;
        r.readAsDataURL(f);
      });

    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const b64 = await toBase64(file);
      const result = await analyzeNecklaceImage(b64);
      setAnalysis(result);
      // Auto-apply detected config
      setConfig({
        chainType:       result.chainType,
        metal:           result.metal,
        pendantGemstone: result.pendantGemstone,
        chainLength:     result.chainLength,
        pendantSize:     result.pendantSize,
      });
    } catch (e: any) {
      console.error('Analysis failed:', e);
      setAnalyzeError('Could not analyze image. Using defaults.');
    } finally {
      setIsAnalyzing(false);
    }
  }, [setUploadedImageUrl, setIsAnalyzing, setAnalysis, setConfig]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <div className="studio">
      {/* ── Nav ──────────────────────────────────────────────────────────── */}
      <header className="nav">
        <div className="brand">
          <span className="brand-mark">◆</span>
          <div>
            <p className="brand-name">JewelAI</p>
            <p className="brand-sub">Necklace Studio</p>
          </div>
        </div>
        <div className="nav-right">
          <span className="status-dot" />
          <span className="status-text">Studio Ready</span>
          <Link href="/select" className="back-btn">← Back</Link>
        </div>
      </header>

      {/* ── Main layout ──────────────────────────────────────────────────── */}
      <main className="layout">

        {/* ── Left: Upload + Controls ────────────────────────────────────── */}
        <aside className="sidebar">
          {/* Upload */}
          <div className="section-label">Upload Necklace</div>
          <div
            className={`upload-zone ${dragOver ? 'drag-active' : ''} ${uploadedImageUrl ? 'has-image' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleInputChange}
            />
            {uploadedImageUrl ? (
              <div className="upload-preview">
                <img src={uploadedImageUrl} alt="Uploaded necklace" className="preview-img" />
                <div className="preview-overlay">
                  <span>Click to change</span>
                </div>
              </div>
            ) : (
              <div className="upload-empty">
                <div className="upload-icon">◇</div>
                <p className="upload-main">Drop necklace image</p>
                <p className="upload-sub">or click to browse</p>
              </div>
            )}
          </div>

          {/* Analysis status */}
          {isAnalyzing && (
            <div className="analyzing-badge">
              <span className="spin">⟳</span>
              Analyzing with GPT-4o...
            </div>
          )}
          {analysis && !isAnalyzing && (
            <div className="analysis-result">
              <span className="analysis-check">✓</span>
              <span>{analysis.description}</span>
            </div>
          )}
          {analyzeError && (
            <div className="analysis-error">{analyzeError}</div>
          )}

          {/* Customization tabs */}
          <div className="section-label" style={{ marginTop: '20px' }}>Customise</div>
          <div className="tabs">
            {(['metal', 'chain', 'gem', 'size'] as const).map((t) => (
              <button
                key={t}
                className={`tab ${activeTab === t ? 'active' : ''}`}
                onClick={() => setActiveTab(t)}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="tab-content">
            {activeTab === 'metal' && (
              <div className="options-grid">
                {METALS.map((m) => (
                  <button
                    key={m.value}
                    className={`swatch-btn ${config.metal === m.value ? 'selected' : ''}`}
                    onClick={() => setConfig({ metal: m.value })}
                  >
                    <span className="swatch" style={{ background: m.color }} />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'chain' && (
              <div className="options-col">
                {CHAIN_TYPES.map((c) => (
                  <button
                    key={c.value}
                    className={`option-row ${config.chainType === c.value ? 'selected' : ''}`}
                    onClick={() => setConfig({ chainType: c.value })}
                  >
                    {c.label}
                  </button>
                ))}
                <div className="sub-label">Chain Length</div>
                {LENGTHS.map((l) => (
                  <button
                    key={l.value}
                    className={`option-row ${config.chainLength === l.value ? 'selected' : ''}`}
                    onClick={() => setConfig({ chainLength: l.value })}
                  >
                    <span>{l.label}</span>
                    <span className="option-meta">{l.inch}</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'gem' && (
              <div className="options-grid">
                {GEMSTONES.map((g) => (
                  <button
                    key={g.value}
                    className={`swatch-btn ${config.pendantGemstone === g.value ? 'selected' : ''}`}
                    onClick={() => setConfig({ pendantGemstone: g.value })}
                  >
                    <span
                      className="swatch"
                      style={{
                        background: g.color,
                        border: g.value === 'diamond' ? '1px solid #aaa' : 'none',
                      }}
                    />
                    <span>{g.label}</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'size' && (
              <div className="options-col">
                <div className="sub-label">Pendant Size</div>
                {SIZES.map((s) => (
                  <button
                    key={s.value}
                    className={`option-row ${config.pendantSize === s.value ? 'selected' : ''}`}
                    onClick={() => setConfig({ pendantSize: s.value })}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detected tags */}
          {analysis && (
            <div className="detected-row">
              <span className="tag">{analysis.chainType}</span>
              <span className="tag">{analysis.metal}</span>
              {analysis.hasPendant && <span className="tag">{analysis.pendantGemstone}</span>}
            </div>
          )}
        </aside>

        {/* ── Center: 3D Viewer ──────────────────────────────────────────── */}
        <section className="viewer-panel">
          <div className="viewer-top-bar">
            <div className="viewer-badges">
              <span className="vbadge">
                {config.pendantGemstone !== 'none' ? config.pendantGemstone : 'No stone'}
              </span>
              <span className="vbadge">{config.metal.replace('-', ' ')}</span>
              <span className="vbadge">{config.chainType}</span>
            </div>
            <div className="view-hint">Drag to rotate · Scroll to zoom</div>
          </div>

          <div className="viewer-canvas">
            {!uploadedImageUrl ? (
              <div className="viewer-empty">
                <div className="empty-necklace-icon">
                  <svg viewBox="0 0 120 120" width="90" height="90" fill="none">
                    <path
                      d="M20 30 Q60 90 100 30"
                      stroke="rgba(245,210,124,0.3)"
                      strokeWidth="3"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <circle cx="60" cy="92" r="10" fill="rgba(245,210,124,0.15)" stroke="rgba(245,210,124,0.3)" strokeWidth="1.5" />
                  </svg>
                </div>
                <p className="empty-label">Upload a necklace image to preview</p>
                <p className="empty-sub">The 3D model will appear here</p>
              </div>
            ) : (
              <NecklaceViewer3D config={config} uploadedImageUrl={uploadedImageUrl} />
            )}
          </div>

          <div className="viewer-bottom-bar">
            <span className="viewer-status">
              {isAnalyzing
                ? '⟳ Analyzing image...'
                : uploadedImageUrl
                ? '● 3D Preview Active'
                : '○ Waiting for upload'}
            </span>
            <button
              className="tryon-btn"
              disabled={!uploadedImageUrl}
              onClick={() => alert('Virtual Try-On coming in Step 2!')}
            >
              ◉ Live Try-On
            </button>
          </div>
        </section>

      </main>

      {/* ── Styles ───────────────────────────────────────────────────────── */}
      <style jsx>{`
        .studio {
          min-height: 100vh;
          background: radial-gradient(circle at 20% 20%, rgba(255,236,210,0.06), transparent 50%),
                      radial-gradient(circle at 80% 70%, rgba(20,40,60,0.8), rgba(5,10,20,0.97) 55%),
                      #05080f;
          color: #f8f2e7;
          display: flex;
          flex-direction: column;
          font-family: 'DM Sans', sans-serif;
        }

        /* Nav */
        .nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 40px;
          border-bottom: 1px solid rgba(245,210,124,0.12);
          background: rgba(4,6,12,0.8);
          backdrop-filter: blur(12px);
          position: sticky;
          top: 0;
          z-index: 20;
        }
        .brand { display: flex; align-items: center; gap: 12px; }
        .brand-mark {
          width: 34px; height: 34px;
          display: grid; place-items: center;
          border-radius: 10px;
          background: linear-gradient(135deg,#f5d27c,#a76a08);
          color: #1b1207; font-size: 14px;
        }
        .brand-name { font-family:'Cormorant Garamond',serif; font-size:20px; }
        .brand-sub { font-size:10px; letter-spacing:3px; text-transform:uppercase; color:rgba(255,242,215,0.5); }
        .nav-right { display:flex; align-items:center; gap:16px; }
        .status-dot { width:7px; height:7px; border-radius:50%; background:#4ade80; box-shadow:0 0 8px #4ade80; }
        .status-text { font-size:11px; text-transform:uppercase; letter-spacing:2px; color:rgba(255,242,215,0.5); }
        .back-btn {
          padding:8px 18px; border-radius:999px;
          border:1px solid rgba(245,210,124,0.3);
          color:rgba(245,210,124,0.8); font-size:12px;
          text-decoration:none; transition:all .2s;
        }
        .back-btn:hover { background:rgba(245,210,124,0.1); }

        /* Layout */
        .layout {
          display: grid;
          grid-template-columns: 280px 1fr;
          flex: 1;
          height: calc(100vh - 69px);
          overflow: hidden;
        }

        /* Sidebar */
        .sidebar {
          border-right: 1px solid rgba(245,210,124,0.1);
          padding: 20px 18px;
          overflow-y: auto;
          background: rgba(4,6,12,0.4);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .sidebar::-webkit-scrollbar { width:4px; }
        .sidebar::-webkit-scrollbar-thumb { background:rgba(245,210,124,0.2); border-radius:2px; }

        .section-label {
          font-size:10px; text-transform:uppercase; letter-spacing:3px;
          color:rgba(245,210,124,0.6); margin-bottom:2px;
        }

        /* Upload zone */
        .upload-zone {
          border: 1px dashed rgba(245,210,124,0.25);
          border-radius: 14px;
          cursor: pointer;
          overflow: hidden;
          transition: border-color .2s, background .2s;
          min-height: 130px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255,255,255,0.02);
        }
        .upload-zone:hover, .upload-zone.drag-active {
          border-color: rgba(245,210,124,0.6);
          background: rgba(245,210,124,0.04);
        }
        .upload-empty { text-align:center; padding:20px; }
        .upload-icon { font-size:28px; color:rgba(245,210,124,0.4); margin-bottom:8px; }
        .upload-main { font-size:13px; color:rgba(255,242,215,0.7); }
        .upload-sub { font-size:11px; color:rgba(255,242,215,0.35); margin-top:4px; }
        .upload-preview { position:relative; width:100%; }
        .preview-img { width:100%; height:130px; object-fit:cover; display:block; }
        .preview-overlay {
          position:absolute; inset:0; background:rgba(0,0,0,0);
          display:flex; align-items:center; justify-content:center;
          font-size:12px; text-transform:uppercase; letter-spacing:2px;
          color:transparent; transition:all .2s;
        }
        .upload-preview:hover .preview-overlay {
          background:rgba(0,0,0,0.5); color:rgba(245,210,124,0.9);
        }

        /* Status badges */
        .analyzing-badge {
          display:flex; align-items:center; gap:8px;
          font-size:11px; color:rgba(245,210,124,0.8);
          padding:8px 12px; border-radius:8px;
          background:rgba(245,210,124,0.06);
          border:1px solid rgba(245,210,124,0.15);
        }
        .spin { display:inline-block; animation:spin .8s linear infinite; }
        .analysis-result {
          display:flex; align-items:flex-start; gap:8px;
          font-size:11px; color:rgba(180,255,180,0.8);
          padding:8px 12px; border-radius:8px;
          background:rgba(74,222,128,0.06);
          border:1px solid rgba(74,222,128,0.15);
        }
        .analysis-check { color:#4ade80; flex-shrink:0; }
        .analysis-error {
          font-size:11px; color:rgba(255,160,130,0.8);
          padding:8px 12px; border-radius:8px;
          background:rgba(255,100,80,0.06);
          border:1px solid rgba(255,100,80,0.2);
        }

        /* Tabs */
        .tabs {
          display:grid; grid-template-columns:repeat(4,1fr);
          border:1px solid rgba(245,210,124,0.15);
          border-radius:10px; overflow:hidden;
        }
        .tab {
          padding:8px 4px; font-size:11px; text-transform:uppercase;
          letter-spacing:1px; background:transparent;
          color:rgba(255,242,215,0.45); cursor:pointer;
          border:none; transition:all .2s;
        }
        .tab:hover { color:rgba(255,242,215,0.8); background:rgba(255,255,255,0.03); }
        .tab.active { background:rgba(245,210,124,0.12); color:rgba(245,210,124,0.9); }

        /* Tab content */
        .tab-content { min-height:160px; }
        .options-grid {
          display:grid; grid-template-columns:repeat(2,1fr); gap:6px;
        }
        .swatch-btn {
          display:flex; align-items:center; gap:8px;
          padding:9px 10px; border-radius:9px;
          border:1px solid rgba(255,255,255,0.07);
          background:rgba(255,255,255,0.02);
          color:rgba(255,242,215,0.75); font-size:11px;
          cursor:pointer; transition:all .2s; text-align:left;
        }
        .swatch-btn:hover { border-color:rgba(245,210,124,0.3); }
        .swatch-btn.selected { border-color:rgba(245,210,124,0.7); background:rgba(245,210,124,0.08); color:#f5d27c; }
        .swatch { width:14px; height:14px; border-radius:50%; flex-shrink:0; }
        .options-col { display:flex; flex-direction:column; gap:5px; }
        .option-row {
          display:flex; align-items:center; justify-content:space-between;
          padding:9px 12px; border-radius:9px;
          border:1px solid rgba(255,255,255,0.07);
          background:rgba(255,255,255,0.02);
          color:rgba(255,242,215,0.75); font-size:12px;
          cursor:pointer; transition:all .2s; width:100%;
        }
        .option-row:hover { border-color:rgba(245,210,124,0.3); }
        .option-row.selected { border-color:rgba(245,210,124,0.7); background:rgba(245,210,124,0.08); color:#f5d27c; }
        .option-meta { font-size:10px; color:rgba(255,242,215,0.35); }
        .sub-label { font-size:10px; text-transform:uppercase; letter-spacing:2px; color:rgba(245,210,124,0.45); margin:8px 0 4px; }

        /* Detected tags */
        .detected-row { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }
        .tag {
          padding:3px 10px; border-radius:999px; font-size:10px;
          text-transform:uppercase; letter-spacing:1.5px;
          border:1px solid rgba(245,210,124,0.3); color:rgba(245,210,124,0.7);
        }

        /* Viewer panel */
        .viewer-panel {
          display:flex; flex-direction:column;
          background: rgba(5,8,15,0.6);
          position: relative;
        }
        .viewer-top-bar {
          display:flex; align-items:center; justify-content:space-between;
          padding:12px 24px;
          border-bottom:1px solid rgba(245,210,124,0.08);
        }
        .viewer-badges { display:flex; gap:8px; }
        .vbadge {
          padding:4px 12px; border-radius:999px; font-size:11px;
          text-transform:capitalize; letter-spacing:1px;
          background:rgba(245,210,124,0.08);
          border:1px solid rgba(245,210,124,0.2);
          color:rgba(245,210,124,0.8);
        }
        .view-hint { font-size:10px; text-transform:uppercase; letter-spacing:2px; color:rgba(255,242,215,0.25); }

        .viewer-canvas {
          flex:1;
          position:relative;
          display:flex; align-items:center; justify-content:center;
        }
        .viewer-empty {
          display:flex; flex-direction:column; align-items:center;
          gap:12px; color:rgba(255,242,215,0.25);
        }
        .empty-label { font-size:14px; letter-spacing:1px; }
        .empty-sub { font-size:12px; color:rgba(255,242,215,0.15); }
        .empty-necklace-icon { opacity:0.6; }

        .viewer-bottom-bar {
          display:flex; align-items:center; justify-content:space-between;
          padding:14px 24px;
          border-top:1px solid rgba(245,210,124,0.08);
        }
        .viewer-status { font-size:11px; text-transform:uppercase; letter-spacing:2px; color:rgba(255,242,215,0.35); }
        .tryon-btn {
          padding:10px 24px; border-radius:999px;
          background: linear-gradient(120deg,#f0d08b,#b9831c);
          color:#1f1408; font-weight:700; font-size:12px;
          letter-spacing:1px; border:none; cursor:pointer;
          transition:all .2s; box-shadow:0 8px 20px rgba(10,7,2,0.4);
        }
        .tryon-btn:hover:not(:disabled) { transform:scale(1.04); box-shadow:0 12px 28px rgba(10,7,2,0.5); }
        .tryon-btn:disabled { opacity:0.35; cursor:not-allowed; }

        @keyframes spin { to { transform:rotate(360deg); } }

        @media (max-width: 768px) {
          .layout { grid-template-columns:1fr; grid-template-rows:auto 1fr; height:auto; overflow:visible; }
          .viewer-panel { height:60vh; }
          .nav { padding:14px 20px; }
        }
      `}</style>
    </div>
  );
}