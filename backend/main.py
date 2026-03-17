import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from routers.chat import router as chat_router
from routers.mesh import router as mesh_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Validate required env vars on startup
    required = ["GEMINI_API_KEY"]
    missing = [k for k in required if not os.environ.get(k)]
    if missing:
        print(f"⚠ Warning: Missing env vars: {missing}")
        print("  Chat features will not work without GEMINI_API_KEY")
    else:
        print("✓ All required env vars present")
    yield


app = FastAPI(
    title="JewelAI API",
    description="AI-driven 3D jewelry designer backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router)
app.include_router(mesh_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
