"""
backend/routers/generate_3d.py

Real neural 2D→3D pipeline using Wonder3D.
Calls free HuggingFace Spaces via gradio_client — no API key needed.
Falls back to InstantMesh if Wonder3D is busy.

Install:
    pip install gradio_client huggingface_hub trimesh
"""

import os
import uuid
import asyncio
import tempfile
import shutil
import io
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
import httpx
from PIL import Image, ImageEnhance
import numpy as np



router = APIRouter()

# ── Cache dir for generated GLBs ─────────────────────────────────────────────
CACHE_DIR = Path("/tmp/jewel_3d_cache")
CACHE_DIR.mkdir(parents=True, exist_ok=True)

# ── HuggingFace Spaces that offer Zero123/Wonder3D/InstantMesh inference ─────
# All of these are public Gradio Spaces — no payment required.
# We try them in order; first one that responds wins.
ZERO123_SPACES = [
    s.strip() for s in os.environ.get("ZERO123_SPACE", "").split(",") if s.strip()
]
WONDER3D_SPACES = [
    "OpenGVLab/Wonder3D",            # Official Wonder3D Space
]
INSTANTMESH_SPACES = [
    "TencentARC/InstantMesh",        # InstantMesh fallback
]

HF_TOKEN = os.environ.get("HF_TOKEN", "")  # Optional: speeds up rate limits

# ── Preprocess: background removal + tight crop ──────────────────────────────

def _preprocess_image(image_bytes: bytes, media_type: str) -> Path:
    ext = ".jpg" if "jpeg" in media_type else ".png"
    tmp_img = Path(tempfile.mktemp(suffix=ext))
    img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")

    # Boost contrast slightly to help separation
    img = ImageEnhance.Contrast(img).enhance(1.15)

    arr = np.array(img).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    # Background heuristic: near-white or very low saturation
    maxc = rgb.max(axis=2)
    minc = rgb.min(axis=2)
    sat = (maxc - minc) / (maxc + 1e-6)
    bright = maxc
    bg = (bright > 0.92) & (sat < 0.10)

    # Set background alpha to 0
    arr[..., 3] = np.where(bg, 0.0, arr[..., 3])

    # Crop to non-transparent bbox
    alpha = arr[..., 3]
    ys, xs = np.where(alpha > 0.05)
    if len(xs) > 20 and len(ys) > 20:
        x0, x1 = xs.min(), xs.max()
        y0, y1 = ys.min(), ys.max()
        # Add padding
        pad = int(max(img.size) * 0.06)
        x0 = max(0, x0 - pad)
        y0 = max(0, y0 - pad)
        x1 = min(img.size[0] - 1, x1 + pad)
        y1 = min(img.size[1] - 1, y1 + pad)
        arr = arr[y0:y1 + 1, x0:x1 + 1, :]

    out = Image.fromarray((arr * 255).astype(np.uint8))
    out = out.resize((512, 512), Image.LANCZOS)
    tmp_img.write_bytes(b"")
    out.save(tmp_img)
    return tmp_img

# ── Core: call Wonder3D Space via gradio_client ───────────────────────────────

async def _run_wonder3d(image_bytes: bytes, media_type: str) -> Optional[Path]:
    """
    Submit image to Wonder3D HuggingFace Space and get back a GLB file.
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
    tmp_img = _preprocess_image(image_bytes, media_type)

    loop = asyncio.get_event_loop()

    try:
        result = await loop.run_in_executor(None, lambda: _gradio_call(str(tmp_img)))
        return result
    finally:
        tmp_img.unlink(missing_ok=True)


def _gradio_call(image_path: str) -> Optional[Path]:
    """
    Synchronous gradio_client call — runs in thread pool.
    Tries Zero123 first (if provided), then Wonder3D, then InstantMesh as fallback.
    """
    from gradio_client import Client, handle_file

    spaces_to_try = [(s, _call_zero123_space) for s in ZERO123_SPACES] + [
        (s, _call_wonder3d_space) for s in WONDER3D_SPACES
    ] + [
        (s, _call_instantmesh_space) for s in INSTANTMESH_SPACES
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


def _extract_glb_path(result) -> Optional[str]:
    if isinstance(result, (list, tuple)):
        for item in result:
            if isinstance(item, str) and item.endswith(".glb"):
                return item
            if isinstance(item, dict) and "value" in item:
                v = item["value"]
                if isinstance(v, str) and v.endswith(".glb"):
                    return v
    if isinstance(result, str) and result.endswith(".glb"):
        return result
    return None


def _call_zero123_space(image_path: str, space: str) -> Optional[str]:
    """
    Call a Zero123 Space that outputs a GLB/mesh.
    NOTE: Many Zero123 Spaces only output novel views (images), not meshes.
    This will return None if no GLB is found.
    """
    from gradio_client import Client, handle_file

    hf_kwargs = {"hf_token": HF_TOKEN} if HF_TOKEN else {}
    client = Client(space, **hf_kwargs)

    api_info = None
    try:
        api_info = client.view_api()
    except Exception:
        api_info = None

    candidate_api = []
    if api_info and isinstance(api_info, dict):
        named = api_info.get("named_endpoints", {})
        for name in named.keys():
            low = name.lower()
            if "3d" in low or "mesh" in low or "recon" in low or "image_to_3d" in low:
                candidate_api.append(name)

    candidate_api += ["/image_to_3d", "/generate_3d", "/predict", "/run"]

    for api_name in candidate_api:
        try:
            result = client.predict(image=handle_file(image_path), api_name=api_name)
            glb_path = _extract_glb_path(result)
            if glb_path:
                out = CACHE_DIR / f"{uuid.uuid4()}.glb"
                shutil.copy2(glb_path, out)
                return str(out)
        except Exception:
            continue
    return None


def _call_wonder3d_space(image_path: str, space: str) -> Optional[str]:
    """Call Wonder3D Space with flexible API discovery."""
    from gradio_client import Client, handle_file

    hf_kwargs = {"hf_token": HF_TOKEN} if HF_TOKEN else {}
    client = Client(space, **hf_kwargs)

    api_info = None
    try:
        api_info = client.view_api()
    except Exception:
        api_info = None

    candidate_api = []
    if api_info and isinstance(api_info, dict):
        named = api_info.get("named_endpoints", {})
        for name in named.keys():
            low = name.lower()
            if "3d" in low or "mesh" in low or "recon" in low or "image_to_3d" in low:
                candidate_api.append(name)

    candidate_api += ["/generate_3d", "/image_to_3d", "/predict", "/run"]

    for api_name in candidate_api:
        try:
            result = client.predict(image=handle_file(image_path), api_name=api_name)
            glb_path = _extract_glb_path(result)
            if glb_path:
                out = CACHE_DIR / f"{uuid.uuid4()}.glb"
                shutil.copy2(glb_path, out)
                return str(out)
        except Exception:
            continue
    return None


def _call_instantmesh_space(image_path: str, space: str) -> Optional[str]:
    """Call InstantMesh Space with flexible API discovery."""
    from gradio_client import Client, handle_file

    hf_kwargs = {"hf_token": HF_TOKEN} if HF_TOKEN else {}
    client = Client(space, **hf_kwargs)

    candidate_api = ["/image_to_3d", "/generate_3d", "/predict", "/run"]
    for api_name in candidate_api:
        try:
            result = client.predict(image=handle_file(image_path), api_name=api_name)
            glb_path = _extract_glb_path(result)
            if glb_path:
                out = CACHE_DIR / f"{uuid.uuid4()}.glb"
                shutil.copy2(glb_path, out)
                return str(out)
        except Exception:
            continue
    return None


# ── FastAPI Route ─────────────────────────────────────────────────────────────

@router.post("/generate-3d")
async def generate_3d(image: UploadFile = File(...)):
    """
    Accept a ring image, run it through Zero123/Wonder3D (free HuggingFace Space),
    and return the resulting GLB file for display in Three.js / model-viewer.

    Priority:
    1. Zero123 HuggingFace Space (if ZERO123_SPACE is set)
    2. Wonder3D HuggingFace Space — free, cloud GPU
    3. InstantMesh HuggingFace Space — free fallback
    """
    if not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Not an image file")

    contents = await image.read()

    # Try cloud Spaces first
    glb_path = await _run_wonder3d(contents, image.content_type)

    if not glb_path or not glb_path.exists():
        raise HTTPException(
            status_code=503,
            detail=(
                "3D generation unavailable. "
                "Either Wonder3D/InstantMesh Spaces are busy or gradio_client is not installed. "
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
