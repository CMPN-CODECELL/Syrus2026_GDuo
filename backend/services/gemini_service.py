import os
import json
import re
import asyncio
from typing import AsyncGenerator, Optional, List, Tuple, Dict, Any
import google.generativeai as genai
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np
import io
import colorsys
import httpx

from models.schemas import ChatMessage, RingConfig

# ══════════════════════════════════════════════════════════════════════════════
# SYSTEM PROMPT
# ══════════════════════════════════════════════════════════════════════════════

SYSTEM_PROMPT = """You are JewelAI, an expert jewelry designer. You have TWO modes:

═══════════════════════════════════════════════
MODE 1 — DESIGN (no ring exists yet)
═══════════════════════════════════════════════
Ask focused 1-2 questions per turn to gather ALL fields:
1. style   : solitaire | halo | eternity | cluster | split | pave
2. metal   : gold | silver | platinum | rose-gold | blackened
3. gem     : diamond | cubic-zirconia | ruby | emerald | sapphire | amethyst | topaz | morganite | none
4. gemShape: round | princess | emerald-cut | marquise | oval | pear | cushion
5. gemSize : 0.3 tiny → 0.65 small → 1.0 medium → 1.5 large → 2.2 statement
6. bandWidth: 0.05 thin → 0.10 medium → 0.16 thick → 0.24 bold
7. bandProfile: flat | semi-flat | round | high-dome | knife-edge

When ALL confirmed, emit:
<RING_CONFIG>{"style":"...","metal":"...","gem":"...","gemShape":"...","gemSize":1.0,"bandWidth":0.08,"bandProfile":"round"}</RING_CONFIG>

═══════════════════════════════════════════════
MODE 2 — MODIFY (ring already exists)
═══════════════════════════════════════════════
Emit ONLY changed fields:
<RING_DELTA>{"gemShape":"marquise"}</RING_DELTA>

Shape aliases: almond→marquise, square→princess, teardrop→pear, rectangular→emerald-cut
Size: tiny→0.35, small→0.65, medium→1.0, large→1.5, huge→2.0
Band: thin→0.05, medium→0.08, thick→0.14, bold→0.22, thicker→+0.04, thinner→-0.03

RULES: Keep modification responses SHORT. Emit tag at END. Never mix CONFIG and DELTA."""


# ══════════════════════════════════════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def _get_gemini_key() -> str:
    k = os.environ.get("GEMINI_API_KEY", "").strip()
    if not k: raise EnvironmentError("GEMINI_API_KEY not set")
    return k

def _get_claude_key() -> str:
    k = os.environ.get("ANTHROPIC_API_KEY", "").strip()
    if not k: raise EnvironmentError("ANTHROPIC_API_KEY not set")
    return k

def _quick(t: str) -> RingConfig:
    t = t.lower()
    return RingConfig(
        metal=("platinum" if "platinum" in t else "silver" if "silver" in t
               else "rose-gold" if "rose" in t else "gold"),
        gem=("cubic-zirconia" if "cubic" in t or "zirconia" in t else
             "ruby" if "ruby" in t else "emerald" if "emerald" in t
             else "sapphire" if "sapphire" in t else "amethyst" if "amethyst" in t
             else "topaz" if "topaz" in t else "morganite" if "morganite" in t
             else "diamond"),
        style=("halo" if "halo" in t else "split" if "split" in t
               else "cluster" if "cluster" in t else "eternity" if "eternity" in t
               else "pave" if "pave" in t else "solitaire"),
        gemSize=1.0, bandWidth=0.05, bandProfile="round",
    )


# ══════════════════════════════════════════════════════════════════════════════
# CLIP
# ══════════════════════════════════════════════════════════════════════════════

_clip_model = _clip_proc = None
_CLIP_READY = False

def _load_clip() -> bool:
    global _clip_model, _clip_proc, _CLIP_READY
    if _CLIP_READY: return True
    try:
        from transformers import CLIPModel, CLIPProcessor
        import torch
        _clip_model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
        _clip_proc  = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
        _clip_model.eval()
        _CLIP_READY = True
        print("✓ CLIP ready")
        return True
    except Exception as e:
        print(f"⚠ CLIP unavailable: {e}")
        return False

def _clip_top(img, labels):
    import torch
    inp = _clip_proc(text=labels, images=img, return_tensors="pt", padding=True)
    with torch.no_grad():
        p = _clip_model(**inp).logits_per_image[0].softmax(dim=0).cpu().numpy()
    i = int(np.argmax(p))
    return labels[i], float(p[i])

def _clip_topk(img, labels, k=3):
    import torch
    inp = _clip_proc(text=labels, images=img, return_tensors="pt", padding=True)
    with torch.no_grad():
        p = _clip_model(**inp).logits_per_image[0].softmax(dim=0).cpu().numpy()
    return [(labels[i], float(p[i])) for i in np.argsort(p)[::-1][:k]]


# ══════════════════════════════════════════════════════════════════════════════
# STONE COUNTING — the key fix for eternity misfire
# ══════════════════════════════════════════════════════════════════════════════

def _count_and_locate_stones(img: Image.Image) -> Dict[str, Any]:
    """
    Count stones AND determine their spatial distribution.
    Returns:
        count        : int  — total bright stone-like regions
        top_frac     : float — fraction of stones in top 40% of image (gem zone)
        spread_frac  : float — how evenly distributed around the band (0=top only, 1=all around)
        positions    : list of (x_norm, y_norm) normalized 0-1
    """
    arr = np.array(img.convert("RGB"))
    H, W = arr.shape[:2]

    # Try scikit-image LoG first
    try:
        from skimage.feature import blob_log
        from skimage.color   import rgb2gray
        from skimage         import exposure

        gray = rgb2gray(arr)
        gray = exposure.equalize_adapthist(gray, clip_limit=0.03)

        min_s = max(2.0, W * 0.010)
        max_s = min(W * 0.20, 55.0)
        blobs = blob_log(gray, min_sigma=min_s, max_sigma=max_s,
                         num_sigma=10, threshold=0.06, overlap=0.35)

        bright = []
        for y, x, sigma in blobs:
            r   = int(sigma * 1.4)
            roi = arr[max(0,int(y)-r):min(H,int(y)+r), max(0,int(x)-r):min(W,int(x)+r)]
            if roi.size == 0: continue
            brightness = float(np.mean(roi))
            sat_std    = float(np.std(roi))
            # Keep if bright OR colorful (colored gems)
            if brightness > 110 or sat_std > 25:
                bright.append((float(x)/W, float(y)/H, float(sigma*1.4)))

        # Deduplicate overlapping blobs
        final = []
        for b in sorted(bright, key=lambda v: -(v[2])):
            if not any(((b[0]-f[0])**2+(b[1]-f[1])**2)**0.5 < (b[2]+f[2])/(W*0.5)*0.8
                       for f in final):
                final.append(b)

        if len(final) > 0:
            positions   = [(b[0], b[1]) for b in final]
            top_frac    = sum(1 for _,y,_ in final if y < 0.50) / len(final)
            # Spread: measure how evenly stones cover the full y range
            ys          = [b[1] for b in final]
            spread_frac = (max(ys) - min(ys)) if len(ys) > 1 else 0.0
            return {"count": len(final), "positions": positions,
                    "top_frac": top_frac, "spread_frac": spread_frac,
                    "note": f"LoG: {len(final)} blobs"}

    except Exception as e:
        pass

    # Fallback: connected components
    try:
        from scipy import ndimage
        gray_arr = np.mean(arr, axis=2)
        thresh   = np.percentile(gray_arr, 86)
        bright_m = (gray_arr > thresh).astype(np.uint8)
        lbl, n   = ndimage.label(bright_m)
        px_min   = (H*W)*0.0002
        px_max   = (H*W)*0.06
        blobs2   = []
        for i in range(1, n+1):
            mask = (lbl == i)
            if px_min < mask.sum() < px_max:
                ys, xs = np.where(mask)
                blobs2.append((float(xs.mean())/W, float(ys.mean())/H))
        count   = len(blobs2)
        top_f   = sum(1 for _,y in blobs2 if y < 0.50) / max(count, 1)
        ys2     = [b[1] for b in blobs2]
        spread  = (max(ys2)-min(ys2)) if len(ys2)>1 else 0.0
        return {"count": count, "positions": blobs2,
                "top_frac": top_f, "spread_frac": spread,
                "note": f"CC: {count} regions"}
    except Exception:
        return {"count": 0, "positions": [], "top_frac": 0.5,
                "spread_frac": 0.0, "note": "Count unavailable"}


# ══════════════════════════════════════════════════════════════════════════════
# GEM SHAPE DETECTION
# ══════════════════════════════════════════════════════════════════════════════

def _detect_gem_shape(img: Image.Image) -> Tuple[str, str, float]:
    """
    Detect main gem shape using aspect ratio + solidity on gem zone only.
    Gem zone: top 40% height, center 30% width — very tight to avoid band confusion.
    """
    arr  = np.array(img.convert("RGB"))
    H, W = arr.shape[:2]

    # Very tight gem zone
    g = arr[:int(H*0.40), int(W*0.30):int(W*0.70)]
    if g.size == 0:
        return "round", "Fallback: round", 0.45

    gray = np.mean(g, axis=2)
    thresh = np.percentile(gray, 72)
    mask   = (gray > thresh).astype(np.uint8)

    rows = np.where(np.any(mask, axis=1))[0]
    cols = np.where(np.any(mask, axis=0))[0]
    if len(rows) < 3 or len(cols) < 3:
        return "round", "Insufficient gem data: round", 0.42

    rh  = rows[-1] - rows[0] + 1
    rw  = cols[-1] - cols[0] + 1
    asp = rw / max(rh, 1)

    # Solidity
    solidity = 0.80
    try:
        from scipy import ndimage
        from scipy.spatial import ConvexHull
        lbl, _  = ndimage.label(mask)
        if lbl.max() > 0:
            sizes   = ndimage.sum(mask, lbl, range(1, lbl.max()+1))
            largest = int(np.argmax(sizes)) + 1
            region  = (lbl == largest)
            pts     = np.column_stack(np.where(region))
            if len(pts) > 4:
                hull     = ConvexHull(pts)
                solidity = float(region.sum() / hull.volume)
    except Exception:
        pass

    if solidity > 0.87 and 0.88 <= asp <= 1.14:
        return "princess",    f"Square (sol={solidity:.2f})", 0.82
    if solidity > 0.87 and asp < 0.82:
        return "emerald-cut", f"Rectangle (asp={asp:.2f})", 0.78
    if asp > 1.55 and solidity < 0.80:
        return "marquise",    f"Elongated (asp={asp:.2f})", 0.80
    if 1.20 <= asp <= 1.55:
        return "oval",        f"Oval (asp={asp:.2f})", 0.75
    if asp < 0.80 and solidity > 0.68:
        return "pear",        f"Pear (asp={asp:.2f})", 0.72
    if 0.82 <= asp <= 1.14 and solidity < 0.85:
        return "cushion",     f"Cushion (sol={solidity:.2f})", 0.70
    return "round",           f"Round (asp={asp:.2f})", 0.75


# ══════════════════════════════════════════════════════════════════════════════
# IMPROVED CV ANALYSIS — fixes eternity misfire + diamond detection
# ══════════════════════════════════════════════════════════════════════════════

def _cv_analyze(img: Image.Image, stone_data: Dict) -> Dict:
    """
    Zone-based analysis with spatial stone distribution to fix style detection.

    KEY INSIGHT for style:
    - Solitaire:  1 large bright blob in top-center, no stones on lower band
    - Halo:       1 center stone + ring of small stones around it (top zone)
    - Eternity:   stones distributed ALL THE WAY around, including BOTTOM of band
    - Cluster:    many stones tightly grouped at top-center
    - Pave:       very dense small stones spread across band shoulders
    - Split shank: forked appearance visible in band zone

    We use stone count + spatial distribution (top_frac, spread_frac)
    NOT raw pixel brightness ratios which caused the eternity misfire.
    """
    arr  = np.array(img.convert("RGB"))
    H, W = arr.shape[:2]

    def zone(z):
        if z == "gem":
            # TIGHT gem zone: top 38% height, center 32-68% width
            return arr[:int(H*.38), int(W*.32):int(W*.68)]
        if z == "band_sides":
            # Inner band: 35-82% height, 6-30% and 70-94% width (avoids fingers)
            L = arr[int(H*.35):int(H*.82), int(W*.06):int(W*.30)]
            R = arr[int(H*.35):int(H*.82), int(W*.70):int(W*.94)]
            return np.vstack([L.reshape(-1,3), R.reshape(-1,3)])
        if z == "band_bottom":
            # Bottom of ring: 70-95% height
            return arr[int(H*.70):int(H*.95), int(W*.15):int(W*.85)]
        return arr

    def skin_filter(px):
        """Remove skin-tone pixels (from finger photos)."""
        px = px.astype(float)
        if len(px) == 0: return px.astype(np.uint8)
        max_c = px.max(axis=1) + 1e-8
        min_c = px.min(axis=1)
        sat   = (max_c - min_c) / max_c
        val   = max_c / 255.0
        hue   = np.zeros(len(px))
        mr = px[:,0] == max_c; mg = px[:,1] == max_c; mb = px[:,2] == max_c
        hue[mr] = ((px[:,1]-px[:,2])/(max_c-min_c+1e-8))[mr] % 6 / 6
        hue[mg] = ((px[:,2]-px[:,0])/(max_c-min_c+1e-8))[mg] / 6 + 1/6
        hue[mb] = ((px[:,0]-px[:,1])/(max_c-min_c+1e-8))[mb] / 6 + 2/3
        # Skin: warm hue 0.02-0.11, moderate sat, medium bright
        skin = ((hue>0.02)&(hue<0.11)&(sat>0.18)&(sat<0.72)&(val>0.32)&(val<0.90))
        bg   = ~((px[:,0]>230)&(px[:,1]>230)&(px[:,2]>230))  # not pure white
        bk   = ~((px[:,0]<18) &(px[:,1]<18) &(px[:,2]<18))   # not pure black
        keep = bg & bk & ~skin
        result = px[keep]
        return result.astype(np.uint8) if len(result) > 30 else px.astype(np.uint8)

    def hsv(c): return colorsys.rgb_to_hsv(*(np.clip(c,0,255)/255))

    def km(px, k=10):
        if len(px) < k: return px.astype(float)
        idx = np.random.choice(len(px), min(2000,len(px)), replace=False)
        pts = px[idx].astype(float)
        cen = pts[np.linspace(0,len(pts)-1,k,dtype=int)].copy()
        for _ in range(8):
            d  = pts[:,None,:] - cen[None,:,:]
            lb = np.argmin(np.sum(d**2,axis=2),axis=1)
            nc = np.zeros_like(cen); cnt = np.zeros(k)
            for j in range(k):
                m = lb==j
                if m.sum(): nc[j]=pts[m].mean(0); cnt[j]=m.sum()
            cen = nc
        return cen[np.argsort(-cnt)]

    # ── METAL ────────────────────────────────────────────────────────────────
    bpx  = skin_filter(zone("band_sides").reshape(-1,3))
    sc   = {"gold":0,"rose-gold":0,"silver":0,"platinum":0,"blackened":0}
    for i, c in enumerate(km(bpx,10)[:8]):
        h,s,v = hsv(c); w = 1/(i+1)
        if 0.06<=h<=0.20 and s>0.14 and v>0.30: sc["gold"]     +=s*v*w*3.5
        rh = min(h,1-h)
        if rh<0.07 and s>0.07 and v>0.35 and s<0.55: sc["rose-gold"]+=s*v*w*3.0
        if v<0.24 and s<0.22:                     sc["blackened"]+=(1-v)*w*3.0
        if s<0.10 and v>0.86:                     sc["platinum"] +=v*w*4.0
        elif s<0.12 and 0.50<v<=0.86:             sc["silver"]   +=v*w*2.8
    metal = max(sc, key=sc.get)
    mconf = sc[metal] / (sum(sc.values()) or 1)

    # ── GEM — focus tightly on gem zone only ─────────────────────────────────
    gpx   = zone("gem").reshape(-1,3)
    # Remove white background and dark areas
    g_arr = gpx.astype(float)
    keep  = ~((g_arr[:,0]>235)&(g_arr[:,1]>235)&(g_arr[:,2]>235)) & \
            ~((g_arr[:,0]<20) &(g_arr[:,1]<20) &(g_arr[:,2]<20))
    gpx   = gpx[keep] if keep.sum() > 20 else gpx

    gcens = km(gpx, 12)
    # Diamond: majority of gem-zone clusters bright + colorless
    n_dia     = sum(1 for c in gcens[:10] if hsv(c)[2]>0.72 and hsv(c)[1]<0.20)
    dia_ratio = n_dia / max(len(gcens[:10]),1)

    gem = "diamond"; gconf = 0.5
    if dia_ratio >= 0.35:
        gem = "diamond"; gconf = min(0.48+dia_ratio*0.55, 0.94)
    else:
        GEM_MAP = [
            (0.00,0.04,"ruby"),(0.95,1.00,"ruby"),
            (0.04,0.09,"morganite"),(0.09,0.17,"topaz"),
            (0.22,0.42,"emerald"),(0.42,0.53,"topaz"),
            (0.53,0.70,"sapphire"),(0.70,0.82,"amethyst"),
            (0.82,0.95,"morganite"),
        ]
        bg, bc = "diamond", 0.20
        for c in gcens[:10]:
            h,s,v = hsv(c)
            if s < 0.14 or v < 0.14: continue
            for lo, hi, gname in GEM_MAP:
                score = s*v*(1-abs(h-(lo+hi)/2)/max(hi-lo,0.01))
                if lo<=h<=hi and score>bc: bg,bc = gname,score
        gem = bg; gconf = min(bc*1.6, 0.94)

    # ── STYLE — use stone count + spatial distribution ────────────────────────
    count      = stone_data.get("count", 0)
    top_frac   = stone_data.get("top_frac", 0.6)     # fraction of stones in top half
    spread     = stone_data.get("spread_frac", 0.0)  # y-range spread 0-1

    # Eternity: stones spread ALL AROUND the band (high spread, low top_frac)
    # Key: true eternity has stones even at bottom → spread > 0.65, top_frac < 0.70
    # Solitaire: 1-3 stones, all in top zone (top_frac > 0.85)
    # Halo: moderate count 8-20, mostly in top zone
    # Pave: dense many stones across shoulders

    if count <= 0:
        style, sconf = "solitaire", 0.62
    elif count == 1:
        style, sconf = "solitaire", 0.88
    elif count <= 3 and top_frac >= 0.75:
        style, sconf = "solitaire", 0.82
    elif top_frac >= 0.80:
        style, sconf = ("pave", 0.74) if count >= 14 else ("halo", 0.76)
    elif count >= 12 and spread >= 0.60 and top_frac < 0.70:
        # Stones genuinely distributed around full band
        style, sconf = "eternity", 0.85
    elif 5 <= count <= 25 and top_frac >= 0.65:
        # Many stones but mostly at top → halo or pave shoulders
        if count >= 14:
            style, sconf = "pave", 0.76
        else:
            style, sconf = "halo", 0.80
    elif count >= 4 and top_frac >= 0.80:
        # Moderate stones concentrated at top
        style, sconf = "halo", 0.74
    elif count > 25 and spread >= 0.55:
        style, sconf = "eternity", 0.80
    else:
        # Default: solitaire — much safer than eternity
        style, sconf = "solitaire", 0.60

    # Double-check: if we get "eternity" but bottom zone has NO bright pixels, override
    if style == "eternity":
        bottom_zone = zone("band_bottom")
        if bottom_zone.size > 0:
            bz_gray   = np.mean(bottom_zone, axis=2)
            bz_bright = (bz_gray > 180).mean()
            if bz_bright < 0.03:  # bottom is dark → no stones there → not eternity
                style, sconf = "solitaire" if count <= 4 else "halo", 0.70

    # ── SIZE ─────────────────────────────────────────────────────────────────
    gzone = zone("gem").astype(float)
    hsvg  = np.array([colorsys.rgb_to_hsv(*(p/255)) for p in gzone.reshape(-1,3)])
    gem_f = (((hsvg[:,2]>0.70)&(hsvg[:,1]<0.18))
            |((hsvg[:,1]>0.22)&(hsvg[:,2]>0.46))).mean()
    size  = (2.0 if gem_f>0.22 else 1.6 if gem_f>0.14 else
             1.2 if gem_f>0.08 else 1.0 if gem_f>0.04 else
             0.7 if gem_f>0.018 else 0.50)

    # Guard: large center stone should not be eternity
    if style == "eternity" and size >= 0.95 and top_frac >= 0.70:
        style, sconf = "solitaire", 0.78

    # ── BAND WIDTH ────────────────────────────────────────────────────────────
    # Sample a horizontal row at mid-band height
    row_y = int(H * 0.62)
    row   = np.mean(arr[row_y, :, :], axis=1)
    vis   = np.where((row > 22) & (row < 232))[0]
    br    = (vis[-1]-vis[0])/W if len(vis) > 4 else 0.28
    # Map to THINNER band widths (fix for "too thick" complaint)
    bw    = (0.18 if br>0.55 else 0.14 if br>0.42 else
             0.10 if br>0.28 else 0.07 if br>0.16 else 0.05)

    # ── PROFILE ──────────────────────────────────────────────────────────────
    lb = arr[int(H*.46):int(H*.76), :int(W*.22)]
    if lb.size > 0:
        col = np.mean(np.mean(lb,axis=2),axis=0)
        col = (col-col.min())/(col.max()-col.min()+1e-8)
        d   = float(col[len(col)//2]-(col[0]+col[-1])/2)
        profile = ("high-dome" if d>0.40 else "round" if d>0.18
                   else "semi-flat" if d>0.04 else
                   "knife-edge" if d<-0.12 else "flat")
    else:
        profile = "round"

    def tag(c): return "✓High" if c>0.65 else ("~Med" if c>0.40 else "?Low")
    return {
        "metal":metal,"mconf":mconf,
        "gem":gem,"gconf":gconf,
        "style":style,"sconf":sconf,
        "size":size,"bw":bw,"profile":profile,
        "components":[
            f"⚪ Metal: {metal} [{tag(mconf)}]",
            f"💍 Gem: {gem} [{tag(gconf)}] (dia_ratio={dia_ratio:.2f})",
            f"🎨 Style: {style} [{tag(sconf)}] (count={count}, top={top_frac:.2f}, spread={spread:.2f})",
            f"📏 Size: {size:.1f}×",
            f"📐 Band: {bw:.2f}",
            f"🔲 Profile: {profile}",
        ]
    }


# ══════════════════════════════════════════════════════════════════════════════
# CLIP CLASSIFIERS
# ══════════════════════════════════════════════════════════════════════════════

def _c_metal(img):
    L=["jewelry ring with warm yellow gold band",
       "jewelry ring with pink rose gold band",
       "jewelry ring with cool white silver band",
       "jewelry ring with bright white platinum band",
       "jewelry ring with dark black oxidized metal band"]
    M={L[0]:"gold",L[1]:"rose-gold",L[2]:"silver",L[3]:"platinum",L[4]:"blackened"}
    l,c=_clip_top(img,L); return M[l],f"CLIP metal:{M[l]}({c:.0%})",c

def _c_gem(img):
    L=["engagement ring with sparkling brilliant cut diamond on prongs",
       "ring with deep red ruby gemstone",
       "ring with rich green emerald gemstone",
       "ring with deep blue sapphire gemstone",
       "ring with purple amethyst gemstone",
       "ring with yellow topaz gemstone",
       "ring with soft pink morganite gemstone",
       "plain wedding band no gemstone"]
    M={L[0]:"diamond",L[1]:"ruby",L[2]:"emerald",L[3]:"sapphire",
       L[4]:"amethyst",L[5]:"topaz",L[6]:"morganite",L[7]:"none"}
    l,c=_clip_top(img,L); return M[l],f"CLIP gem:{M[l]}({c:.0%})",c

def _c_style(img, count, top_frac, spread):
    L=["solitaire ring single large diamond on tall prongs",
       "halo ring small diamonds surrounding center stone",
       "eternity band diamonds going all the way around band",
       "cluster ring many diamonds grouped together at top",
       "split shank ring band forks into two before stone",
       "pave ring tiny diamonds set into band surface"]
    M={L[0]:"solitaire",L[1]:"halo",L[2]:"eternity",
       L[3]:"cluster",L[4]:"split",L[5]:"pave"}
    topk = _clip_topk(img,L,k=3)
    styles = [M[l] for l,_ in topk]

    # Count + distribution override (same logic as CV)
    if count<=1:
        if "solitaire" in styles: return "solitaire",f"CLIP+count:solitaire",0.90
        return "solitaire","count=1→solitaire",0.85
    if count<=3 and top_frac>=0.75:
        return "solitaire",f"count={count},top→solitaire",0.82
    if top_frac>=0.80:
        # Many stones but still all on top → halo/pave, not eternity
        if count>=14: return "pave",f"top-heavy({count})→pave",0.76
        return "halo",f"top-heavy({count})→halo",0.78
    if count>=12 and spread>=0.60 and top_frac<0.70:
        return "eternity",f"CLIP+dist:eternity({count})",0.86
    if 5<=count<=25 and top_frac>=0.65:
        if count>=14: return "pave",f"dense({count})→pave",0.77
        return "halo",f"CLIP+count:halo({count})",0.83
    if count>=4 and top_frac>=0.80:
        return "halo",f"top-heavy({count})→halo",0.75

    l,c = topk[0]; return M[l],f"CLIP style:{M[l]}({c:.0%})",c

def _c_size(img):
    L=["ring with tiny barely visible gemstone",
       "ring with small modest gemstone",
       "ring with medium standard gemstone",
       "ring with large prominent gemstone",
       "ring with huge enormous gemstone"]
    M={L[0]:0.35,L[1]:0.65,L[2]:1.0,L[3]:1.55,L[4]:2.0}
    l,c=_clip_top(img,L); return M[l],f"CLIP size:{M[l]:.1f}×({c:.0%})",c

def _c_band(img):
    L=["ring with very thin delicate narrow band",
       "ring with slim slightly narrow band",
       "ring with medium standard width band",
       "ring with wide thick prominent band"]
    # Thinner values than before
    M={L[0]:0.05,L[1]:0.08,L[2]:0.12,L[3]:0.18}
    l,c=_clip_top(img,L); return M[l],f"CLIP band:{M[l]:.2f}({c:.0%})",c

def _c_profile(img):
    L=["ring with completely flat band","ring with slightly rounded band",
       "ring with fully rounded domed band","ring with high dome curved band",
       "ring with sharp knife edge ridge band"]
    M={L[0]:"flat",L[1]:"semi-flat",L[2]:"round",L[3]:"high-dome",L[4]:"knife-edge"}
    l,c=_clip_top(img,L); return M[l],f"CLIP profile:{M[l]}({c:.0%})",c


# ══════════════════════════════════════════════════════════════════════════════
# MASTER ANALYSIS
# ══════════════════════════════════════════════════════════════════════════════

def _full_analysis(image_bytes: bytes) -> dict:
    img_orig = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img_enh  = ImageEnhance.Contrast(img_orig).enhance(1.20)
    img_enh  = ImageEnhance.Sharpness(img_enh).enhance(1.30)
    img_224  = img_enh.resize((224,224), Image.LANCZOS)

    # 1. Count + locate stones FIRST (drives style)
    stone_data  = _count_and_locate_stones(img_enh)
    count       = stone_data.get("count", 0)
    top_frac    = stone_data.get("top_frac", 0.6)
    spread      = stone_data.get("spread_frac", 0.0)

    # 2. Gem shape
    gem_shape, shape_desc, shape_conf = _detect_gem_shape(img_orig)

    def tag(c): return "✓High" if c>0.65 else ("~Med" if c>0.40 else "?Low")

    if _CLIP_READY:
        metal,   md, mc  = _c_metal(img_224)
        gem,     gd, gc  = _c_gem(img_224)
        style,   td, tc  = _c_style(img_224, count, top_frac, spread)
        size,    szd,szc = _c_size(img_224)
        bw,      bd, bc  = _c_band(img_224)
        profile, pd, pc  = _c_profile(img_224)
        # Blend CV if CLIP is uncertain (prevents bad defaults like eternity/pink gem)
        cv = _cv_analyze(img_enh, stone_data)
        if gc < 0.55:
            gem, gc = cv["gem"], max(gc, cv["gconf"])
            gd = f"CV gem:{gem}({gc:.0%})"
        if tc < 0.60:
            style, tc = cv["style"], max(tc, cv["sconf"])
            td = f"CV style:{style}({tc:.0%})"
        if szc < 0.55:
            size = cv["size"]
            szd = f"CV size:{size:.1f}×"
        if bc < 0.55:
            bw = cv["bw"]
            bd = f"CV band:{bw:.2f}"
        if style == "eternity" and size >= 0.95 and top_frac >= 0.70:
            style, td, tc = "solitaire", "rule: center stone", 0.78
        comps = [
            f"💎 Stones: {count} — {stone_data.get('note','')}",
            f"🔷 Shape: {shape_desc} [{tag(shape_conf)}]",
            f"⚪ {md} [{tag(mc)}]",
            f"💍 {gd} [{tag(gc)}]",
            f"🎨 {td} [{tag(tc)}]",
            f"📏 {szd} [{tag(szc)}]",
            f"📐 {bd} [{tag(bc)}]",
            f"🔲 {pd} [{tag(pc)}]",
        ]
    else:
        cv      = _cv_analyze(img_enh, stone_data)
        metal   = cv["metal"];   mc  = cv["mconf"]
        gem     = cv["gem"];     gc  = cv["gconf"]
        style   = cv["style"];   tc  = cv["sconf"]
        size    = cv["size"];    bw  = cv["bw"]
        profile = cv["profile"]
        comps   = [
            f"💎 Stones: {count} — {stone_data.get('note','')}",
            f"🔷 Shape: {shape_desc} [{tag(shape_conf)}]",
        ] + cv["components"] + [
            "⚠ pip install torch transformers  for higher accuracy",
        ]

    return {
        "suggested_config": RingConfig(
            style=style, metal=metal, gem=gem, gemShape=gem_shape,
            gemSize=round(float(size),2),
            bandWidth=round(float(bw),2),
            bandProfile=profile,
        ),
        "detected_components": comps,
    }


# ══════════════════════════════════════════════════════════════════════════════
# CHAT — Claude primary, Gemini fallback
# ══════════════════════════════════════════════════════════════════════════════

MOD_KW = [
    "change","make","switch","update","convert","turn","bigger","smaller",
    "thicker","thinner","wider","slimmer","almond","oval","pear","marquise",
    "round","princess","cushion","square","teardrop","ruby","emerald",
    "sapphire","diamond","amethyst","topaz","morganite","gold","silver",
    "platinum","rose","black","blackened","halo","solitaire","pave",
    "eternity","cluster","split","large","small","tiny","huge","bold",
    "thin","thick","slim",
]

async def stream_chat(
    messages: List[ChatMessage],
    config:   Optional[RingConfig] = None,
) -> AsyncGenerator[str, None]:
    last_msg = messages[-1].content if messages else ""
    is_mod   = config is not None and any(k in last_msg.lower() for k in MOD_KW)
    ctx_msg  = (f"[Current ring: {config.model_dump_json()}]\nModification: {last_msg}"
                if is_mod and config else last_msg)

    # Try Claude first
    try:
        key = _get_claude_key()
        hist = [{"role":m.role,"content":m.content} for m in messages[:-1]]
        if hist and hist[0]["role"]=="user" and config:
            hist[0]["content"] = f"[Ring: {config.model_dump_json()}]\n\n{hist[0]['content']}"
        payload = {
            "model":"claude-sonnet-4-5","max_tokens":700,
            "system":SYSTEM_PROMPT,
            "messages":hist+[{"role":"user","content":ctx_msg}],
            "stream":True,
        }
        async with httpx.AsyncClient(timeout=60) as client:
            async with client.stream("POST","https://api.anthropic.com/v1/messages",
                headers={"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},
                json=payload) as resp:
                if resp.status_code != 200:
                    body = await resp.aread()
                    raise RuntimeError(f"Claude {resp.status_code}: {body.decode()[:200]}")
                async for line in resp.aiter_lines():
                    if not line.startswith("data:"): continue
                    raw = line[5:].strip()
                    if raw == "[DONE]": break
                    try:
                        d = json.loads(raw)
                        if d.get("type")=="content_block_delta":
                            txt = d.get("delta",{}).get("text","")
                            if txt: yield txt
                    except: continue
        return
    except EnvironmentError:
        pass
    except Exception as e:
        yield f"\n\n⚠️ Claude error: {e}\n\nFalling back to Gemini…\n\n"

    # Gemini fallback
    try:
        gkey = _get_gemini_key()
    except EnvironmentError:
        yield "⚠️ No API key (need ANTHROPIC_API_KEY or GEMINI_API_KEY).\n\n"
        yield f"<RING_CONFIG>{_quick(last_msg).model_dump_json()}</RING_CONFIG>"
        return

    genai.configure(api_key=gkey)
    model = genai.GenerativeModel("gemini-2.0-flash", system_instruction=SYSTEM_PROMPT)
    hist2 = []
    for i, m in enumerate(messages[:-1]):
        role = "user" if m.role=="user" else "model"
        content = m.content
        if i==0 and role=="user" and config:
            content = f"[Ring: {config.model_dump_json()}]\n\n{content}"
        hist2.append({"role":role,"parts":[content]})
    chat = model.start_chat(history=hist2)
    try:
        resp = await chat.send_message_async(ctx_msg, stream=True)
        async for chunk in resp:
            if chunk.text: yield chunk.text
    except Exception as e:
        yield f"\n\n⚠️ Gemini error: {e}"


# ══════════════════════════════════════════════════════════════════════════════
# CONFIG EXTRACTION + IMAGE ANALYSIS
# ══════════════════════════════════════════════════════════════════════════════

async def extract_config_from_prompt(prompt: str) -> RingConfig:
    for fn in [_get_claude_key, _get_gemini_key]:
        try:
            key = fn()
            is_claude = fn == _get_claude_key
            if is_claude:
                payload = {"model":"claude-sonnet-4-5","max_tokens":300,"messages":[{"role":"user","content":f'Ring: "{prompt}"\nJSON only: {{"style":"solitaire","metal":"gold","gem":"diamond","gemShape":"round","gemSize":1.0,"bandWidth":0.08,"bandProfile":"round"}}'}]}
                async with httpx.AsyncClient(timeout=30) as client:
                    r = await client.post("https://api.anthropic.com/v1/messages",
                        headers={"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},
                        json=payload)
                    d   = r.json()
                    txt = d["content"][0]["text"].strip()
            else:
                genai.configure(api_key=key)
                model = genai.GenerativeModel("gemini-2.0-flash")
                ep    = f'Ring: "{prompt}"\nJSON only: {{"style":"solitaire","metal":"gold","gem":"diamond","gemShape":"round","gemSize":1.0,"bandWidth":0.08,"bandProfile":"round"}}'
                resp  = await model.generate_content_async(ep)
                txt   = resp.text.strip()
            m = re.search(r'\{.*\}', txt, re.DOTALL)
            if m: return RingConfig(**json.loads(m.group()))
        except Exception:
            pass
    return _quick(prompt)

async def analyze_ring_image(image_bytes: bytes, media_type: str) -> dict:
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, _load_clip)
    try:
        return await loop.run_in_executor(None, _full_analysis, image_bytes)
    except Exception as e:
        return {"suggested_config": RingConfig(), "detected_components": [f"Analysis error: {e}"]}
