from typing import Optional, Literal, List
from pydantic import BaseModel, Field


class RingConfig(BaseModel):
    style: Literal["solitaire", "halo", "eternity", "cluster", "split", "pave"] = "solitaire"
    metal: Literal["gold", "silver", "platinum", "rose-gold", "blackened"] = "gold"
    gem: Literal["diamond", "cubic-zirconia", "ruby", "emerald", "sapphire", "amethyst", "topaz", "morganite", "none"] = "diamond"
    gemShape: Literal["round", "princess", "emerald-cut", "marquise", "oval", "pear", "cushion"] = "round"
    gemSize: float = Field(default=0.65, ge=0.3, le=2.2)
    bandWidth: float = Field(default=0.07, ge=0.07, le=0.32)
    bandProfile: Literal["flat", "semi-flat", "round", "high-dome", "knife-edge"] = "round"
    engraving: Optional[str] = None
    ringSize: Optional[float] = None


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    timestamp: int


class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    config: Optional[RingConfig] = None
    prompt: Optional[str] = None


class GenerateRequest(BaseModel):
    prompt: str
    config: RingConfig


class GenerateResponse(BaseModel):
    config: RingConfig
    generation_id: str
    message: str


class RecognizeResponse(BaseModel):
    detected_components: List[str]
    suggested_config: RingConfig


class HealthResponse(BaseModel):
    status: str
