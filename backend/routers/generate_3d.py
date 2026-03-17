"""
backend/routers/generate_3d.py

Real neural 2D→3D pipeline using TripoSR (Stability AI + Tripo AI).
Calls the free HuggingFace Space via gradio_client — no API key needed.
Falls back to TripoSG Space if TripoSR is busy.

Install:
    pip install gradio_client huggingface_hub trimesh
"""

import os
import uuid
import asyncio
import tempfile
import shutil
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
import httpx



router = APIRouter()

# ── Cache dir for generated GLBs ─────────────────────────────────────────────
CACHE_DIR = Path("/tmp/jewel_3d_cache")
CACHE_DIR.mkdir(parents=True, exist_ok=True)

# ── HuggingFace Spaces that offer free TripoSR inference ─────────────────────
# All of these are public Gradio Spaces — no payment required.
# We try them in order; first one that responds wins.
TRIPOSR_SPACES = [
    "stabilityai/TripoSR",           # Official Stability AI Space
    "JeffreyXiang/TRELLIS",          # TRELLIS (Microsoft, SOTA 2025)
    "ZhengPeng7/BiRefNet_demo",      # Fallback if above are down
]

HF_TOKEN = os.environ.get("HF_TOKEN", "")  # Optional: speeds up rate limits

# ── Core: call TripoSR Space via gradio_client ────────────────────────────────

async def _run_triposr(image_bytes: bytes, media_type: str) -> Optional[Path]:
    """
    Submit image to TripoSR HuggingFace Space and get back a GLB file.
    Uses gradio_client which is completely free.
    Returns path to the GLB file, or None on failure.
    """
    try:
        from gradio_client import Client, handle_file
    except ImportError:
        raise HTTPException(
            status_code=500,
            detail="gradio_client not installed. Run: pip install gradio_client"
        )

    # Save image to a temp file (gradio_client needs a file path)
    ext = ".jpg" if "jpeg" in media_type else ".png"
    tmp_img = Path(tempfile.mktemp(suffix=ext))
    tmp_img.write_bytes(image_bytes)

    loop = asyncio.get_event_loop()

    try:
        result = await loop.run_in_executor(
            None,
            lambda: _gradio_call(str(tmp_img))
        )
        return result
    finally:
        tmp_img.unlink(missing_ok=True)


def _gradio_call(image_path: str) -> Optional[Path]:
    """
    Synchronous gradio_client call — runs in thread pool.
    Tries TripoSR first, then TRELLIS as fallback.
    """
    from gradio_client import Client, handle_file

    spaces_to_try = [
        ("stabilityai/TripoSR",    _call_triposr_space),
        ("JeffreyXiang/TRELLIS",   _call_trellis_space),
    ]

    for space_name, caller in spaces_to_try:
        try:
            print(f"🔄 Trying {space_name}…")
            glb_path = caller(image_path, space_name)
            if glb_path and Path(glb_path).exists():
                print(f"✓ Got GLB from {space_name}")
                return Path(glb_path)
        except Exception as e:
            print(f"⚠ {space_name} failed: {e}")
            continue

    return None


def _call_triposr_space(image_path: str, space: str) -> Optional[str]:
    """Call stabilityai/TripoSR Space."""
    from gradio_client import Client, handle_file

    hf_kwargs = {"hf_token": HF_TOKEN} if HF_TOKEN else {}
    client = Client(space, **hf_kwargs)

    # Step 1: preprocess (background removal)
    preprocessed = client.predict(
        image=handle_file(image_path),
        do_remove_bg=True,
        api_name="/preprocess",
    )

    # Step 2: generate 3D
    result = client.predict(
        image=handle_file(preprocessed),
        mc_resolution=512,          # Increased for maximum detail
        api_name="/generate_3d",
    )

    # Result is a tuple: (model_3d_path, render_video_path)
    if isinstance(result, (list, tuple)):
        glb_path = result[0]
    else:
        glb_path = result

    # Copy to our cache with a stable name
    out = CACHE_DIR / f"{uuid.uuid4()}.glb"
    shutil.copy2(glb_path, out)
    return str(out)


def _call_trellis_space(image_path: str, space: str) -> Optional[str]:
    """Call JeffreyXiang/TRELLIS Space (Microsoft TRELLIS, SOTA 2025)."""
    from gradio_client import Client, handle_file

    hf_kwargs = {"hf_token": HF_TOKEN} if HF_TOKEN else {}
    client = Client(space, **hf_kwargs)

    # Session init
    client.predict(api_name="/start_session")

    # Upload image
    client.predict(
        image=handle_file(image_path),
        api_name="/preprocess_image",
    )

    # Generate 3D (returns video preview + GLB)
    result = client.predict(
        seed=42,
        ss_guidance_strength=7.5,
        ss_sampling_steps=12,
        slat_guidance_strength=3.0,
        slat_sampling_steps=12,
        api_name="/image_to_3d",
    )

    # Extract GLB from result
    glb_path = None
    if isinstance(result, (list, tuple)):
        for item in result:
            if isinstance(item, str) and item.endswith(".glb"):
                glb_path = item
                break
            if isinstance(item, dict) and "value" in item:
                v = item["value"]
                if isinstance(v, str) and v.endswith(".glb"):
                    glb_path = v
                    break

    if not glb_path:
        return None

    out = CACHE_DIR / f"{uuid.uuid4()}.glb"
    shutil.copy2(glb_path, out)
    return str(out)


# ── Fallback: install TripoSR locally if gradio_client fails ─────────────────

async def _run_triposr_local(image_bytes: bytes) -> Optional[Path]:
    """
    Run TripoSR locally if the package is installed.
    Install: pip install tsr  (the official TripoSR pip package)
    Much slower (~60s CPU) but fully offline.
    """
    try:
        import torch
        from tsr.system import TSR
        from tsr.utils import remove_background, resize_foreground
        import PIL.Image as PILImage
        import numpy as np
    except ImportError:
        return None

    loop = asyncio.get_event_loop()

    def _run():
        img = PILImage.open(io.BytesIO(image_bytes)).convert("RGBA")

        device = "cuda" if torch.cuda.is_available() else "cpu"
        print(f"🔄 Running TripoSR locally on {device}…")

        model = TSR.from_pretrained(
            "stabilityai/TripoSR",
            config_name="config.yaml",
            weight_name="model.ckpt",
        )
        model.renderer.set_chunk_size(131072)
        model.to(device)

        # Background removal + foreground resize
        img_no_bg = remove_background(img)
        img_fg    = resize_foreground(img_no_bg, 0.85)

        # Run model
        with torch.no_grad():
            scene_codes = model([img_fg], device=device)

        meshes = model.extract_mesh(scene_codes, resolution=512)
        out = CACHE_DIR / f"{uuid.uuid4()}.glb"
        meshes[0].export(str(out))
        print(f"✓ Local TripoSR done → {out}")
        return out

    try:
        return await loop.run_in_executor(None, _run)
    except Exception as e:
        print(f"⚠ Local TripoSR failed: {e}")
        return None


# ── FastAPI Route ─────────────────────────────────────────────────────────────

@router.post("/generate-3d")
async def generate_3d(image: UploadFile = File(...)):
    """
    Accept a ring image, run it through TripoSR (free HuggingFace Space),
    and return the resulting GLB file for display in Three.js / model-viewer.

    Priority:
    1. TripoSR HuggingFace Space (stabilityai/TripoSR) — free, cloud GPU
    2. TRELLIS HuggingFace Space (JeffreyXiang/TRELLIS) — free, SOTA 2025
    3. Local TripoSR (if tsr package installed) — free, uses your CPU/GPU
    """
    if not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Not an image file")

    contents = await image.read()

    # Try cloud Spaces first
    glb_path = await _run_triposr(contents, image.content_type)

    # If cloud fails, try local
    if not glb_path:
        import io
        glb_path = await _run_triposr_local(contents)

    if not glb_path or not glb_path.exists():
        raise HTTPException(
            status_code=503,
            detail=(
                "3D generation unavailable. "
                "Either HuggingFace Spaces are busy or gradio_client is not installed. "
                "Run: pip install gradio_client"
            )
        )

    generation_id = glb_path.stem
    return FileResponse(
        path=str(glb_path),
        media_type="model/gltf-binary",
        filename=f"ring_{generation_id}.glb",
        headers={
            "X-Generation-Id": generation_id,
            "Cache-Control": "no-cache",
        }
    )


@router.get("/generate-3d/{generation_id}")
async def get_generated_model(generation_id: str):
    """Retrieve a previously generated GLB by ID."""
    glb_path = CACHE_DIR / f"{generation_id}.glb"
    if not glb_path.exists():
        raise HTTPException(status_code=404, detail="Model not found or expired")
    return FileResponse(
        path=str(glb_path),
        media_type="model/gltf-binary",
        filename=f"ring_{generation_id}.glb",
    )
