# Neural 3D Setup Guide — TripoSR + TRELLIS Integration

## What this adds

Your app now has TWO modes in the 3D viewer:
- **Procedural** — current rule-based geometry (instant, always works)
- **Neural 3D** — real AI-generated mesh from your image via TripoSR (takes 30–60s)

The Neural 3D button calls the free HuggingFace Space, gets back a real GLB mesh,
and loads it directly in the viewer alongside your PBR lights.

---

## Step 1 — Install gradio_client in backend

```bash
cd /Users/manasighalsasi/Documents/jewel-ai/jewel-ai/backend
/Library/Frameworks/Python.framework/Versions/3.11/bin/pip3 install gradio_client trimesh
```

---

## Step 2 — Register the new route in main.py

Open `backend/main.py` and add these two lines after your existing router import:

```python
# Add after: from routers.chat import router as chat_router
from routers.generate_3d import router as gen3d_router

# Add after: app.include_router(chat_router)
app.include_router(gen3d_router)
```

---

## Step 3 — Copy the new files

```
backend/routers/generate_3d.py        ← new file
frontend/components/viewer/RingViewer3D.tsx  ← new viewer with Neural 3D button
```

---

## Step 4 — Update your page to use RingViewer3D

In `frontend/app/page.tsx` (or wherever you import RingViewer):

```tsx
// Change from:
import { RingViewer } from '@/components/viewer/RingViewer'

// To:
import { RingViewer3D } from '@/components/viewer/RingViewer3D'

// And in JSX:
<RingViewer3D />
```

---

## Step 5 — Optional: Add your HuggingFace token (speeds things up)

Get a free token at https://huggingface.co/settings/tokens

Add to `backend/.env`:
```
HF_TOKEN=hf_your_token_here
```

---

## Step 6 — Restart backend

```bash
pkill -f uvicorn
cd /Users/manasighalsasi/Documents/jewel-ai/jewel-ai/backend
uvicorn main:app --reload
```

---

## How to use in the browser

1. Click **✦ Neural 3D** button (top-right of the 3D viewer)
2. Upload any ring image
3. Wait ~30–60 seconds (HuggingFace Space queues vary)
4. The real AI-reconstructed GLB loads directly in the viewer
5. You can still orbit, zoom, and switch views

The **Procedural** button always reverts to the instant rule-based ring.

---

## What each platform actually uses (research findings)

| Platform | Core model | Technique |
|---|---|---|
| **Tripo3D** | TripoSR → TripoSG → TripoSF | LRM + Rectified Flow MoE Transformer, SDF VAE |
| **Meshy** | Custom LRM-based | Multi-view diffusion + mesh extraction |
| **CSM (Common Sense Machines)** | Zero123 + LRM | View-conditioned diffusion |
| **Stability AI** | TripoSR (co-developed with Tripo) | Feed-forward single image → triplane → mesh |
| **Microsoft** | TRELLIS | Structured 3D Latents (SLAT), flow matching |

**What they all share:**
1. A **background removal** step first (clean white background)
2. A **view-conditioned diffusion** or **Large Reconstruction Model (LRM)** 
3. **Triplane representation** (3 orthogonal feature planes) → NeRF or SDF
4. **Marching cubes** to extract the final mesh
5. **Texture projection** from the original image

**TripoSR specifically** (which we're calling):
- Feed-forward transformer (no iterative diffusion = fast)
- Trained on Objaverse dataset (~800k 3D objects)
- Outputs a textured GLB in ~0.5s on A100 (slower on HF free tier)
- Completely free and open source (MIT license)

**TRELLIS** (our fallback):
- Microsoft Research 2025
- Uses "Structured 3D Latents" — better geometry than TripoSR
- Also free on HuggingFace Spaces

---

## Why your current approach can't match this

Your current code uses geometry primitives (cylinders, cones, tori).
TripoSR actually looks at the pixels of the image and reconstructs
the 3D shape from learned visual priors — it understands that a ring
has a curved band, that prongs lean inward, that the stone has facets.

The quality difference is: **rule-based cartoon ring** vs **actual 3D reconstruction**.