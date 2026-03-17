import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from models.schemas import ChatRequest, GenerateRequest, GenerateResponse, RecognizeResponse
from services.gemini_service import stream_chat, extract_config_from_prompt, analyze_ring_image

router = APIRouter()


@router.post("/chat")
async def chat(request: ChatRequest):
    """Stream Gemini response for ring design conversation."""

    async def event_stream():
        async for chunk in stream_chat(request.messages, request.config):
            yield chunk

    return StreamingResponse(
        event_stream(),
        media_type="text/plain",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/generate", response_model=GenerateResponse)
async def generate(request: GenerateRequest):
    """Extract ring config from prompt and return it for 3D rendering."""
    config = await extract_config_from_prompt(request.prompt)
    generation_id = str(uuid.uuid4())

    return GenerateResponse(
        config=config,
        generation_id=generation_id,
        message=f"Generated a {config.style} ring in {config.metal} with {config.gem}.",
    )


@router.post("/recognize", response_model=RecognizeResponse)
async def recognize(image: UploadFile = File(...)):
    """Analyze a ring image and return a matching 3D configuration."""
    if not image.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail="File provided is not an image.")
    
    contents = await image.read()
    
    analysis = await analyze_ring_image(contents, image.content_type)
    
    return RecognizeResponse(
        detected_components=analysis.get("detected_components", []),
        suggested_config=analysis.get("suggested_config")
    )
