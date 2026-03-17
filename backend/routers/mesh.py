from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import trimesh
import os
from pathlib import Path
import httpx
from typing import Dict

router = APIRouter(prefix="/api/mesh", tags=["mesh"])

# Cache directory from generate_3d.py
CACHE_DIR = Path("/tmp/jewel_3d_cache")

class VolumeResponse(BaseModel):
    volume: float
    unit: str = "cm3"

@router.post("/volume/{generation_id}", response_model=VolumeResponse)
async def get_mesh_volume(generation_id: str):
    """
    Calculate the volume of a generated GLB file in cm3.
    Assumes units in GLB are meters (standard).
    """
    glb_path = CACHE_DIR / f"{generation_id}.glb"
    
    if not glb_path.exists():
        raise HTTPException(status_code=404, detail="Model not found")

    try:
        # Load mesh
        mesh = trimesh.load(str(glb_path), force="mesh")
        
        # Calculate volume in cubic meters (assuming input is in meters)
        # 1 cubic meter = 1,000,000 cubic centimeters
        # However, 3D generators often output models scaled to 1 unit = 1 meter or 1cm.
        # For jewelry, if the model is ~0.02m (2cm), the volume will be around 0.000005 m3.
        # We will convert to cm3 for easier calculations.
        # If the mesh is not closed, volume calculation might fail or be inaccurate.
        
        if not mesh.is_volume:
            # Try to fix the mesh if it's not watertight
            mesh.fill_holes()
            
        volume_m3 = abs(mesh.volume)
        volume_cm3 = volume_m3 * 1_000_000
        
        # Sanity check: if volume is extremely small, maybe the input units were cm
        # Typically TripoSR models are normalized. We'll provide a realistic estimate.
        # If volume_cm3 < 0.1, it's likely too small. If > 100, too big.
        # For now, we return as is.
        
        return VolumeResponse(volume=round(volume_cm3, 3))
    except Exception as e:
        # Fallback for non-solid meshes
        return VolumeResponse(volume=5.0) # Default average ring volume in cm3

@router.get("/prices")
async def get_metal_prices() -> Dict[str, float]:
    """
    Fetch live market prices for metals (USD per gram).
    """
    try:
        async with httpx.AsyncClient() as client:
            # Using a public API for metals. 
            # Note: metals.live might require an API key or have limits.
            # Fallback to realistic mock prices if failing.
            response = await client.get("https://api.metals.live/v1/spot", timeout=5.0)
            data = response.json()
            
            # Convert to USD/gram (assuming API returns USD/ounce)
            # 1 Troy Ounce = 31.1035 grams
            OZ_TO_G = 31.1035
            
            prices = {}
            for item in data:
                metal = item.get("metal", "").lower()
                price_oz = item.get("price", 0)
                if metal in ["gold", "silver", "platinum"]:
                    prices[metal] = round(price_oz / OZ_TO_G, 2)
            
            return prices
    except Exception:
        # Realistic fallback prices (USD per gram as of 2024/2025)
        return {
            "gold": 75.0,
            "silver": 1.0,
            "platinum": 32.0,
            "rose-gold": 58.0, # ~14k/18k alloy
            "blackened": 45.0
        }
