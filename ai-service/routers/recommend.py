from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from services.recommendation_engine import engine

router = APIRouter()


Purpose = Literal["Family", "Commute", "City", "Performance", "Offroad", "Luxury"]
Fuel = Literal["Petrol", "Diesel", "CNG", "Hybrid", "Electric"]


class RecommendRequest(BaseModel):
    # Keep the original range-based endpoint for older clients.
    model_config = ConfigDict(extra="forbid")
    purpose: Purpose
    budget_range: Literal["Low", "Medium", "High", "Low-Medium", "Medium-High", "Mid"]
    fuel_type: Fuel
    seatingCapacity: int = Field(ge=2, le=9)


class MatchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    purpose: Purpose | Literal["Any"]
    max_price: int = Field(gt=0, le=100_000_000, strict=True)
    seatingCapacity: int = Field(ge=2, le=9, strict=True)
    fuel_type: Fuel | Literal["Any"] = "Any"
    body_style: Literal["Any", "SUV", "MPV", "Hatchback", "Sedan", "Pickup"] = "Any"
    transmission: Literal["Any", "Automatic", "Manual"] = "Any"
    brand: str = Field(default="Any", min_length=1, max_length=60)


@router.post("/recommend")
def get_recommendations(req: MatchRequest | RecommendRequest):
    if isinstance(req, MatchRequest):
        result = engine.match(req)
    else:
        result = engine.recommend(req.purpose, req.budget_range, req.fuel_type, req.seatingCapacity)
    if "error" in result:
        raise HTTPException(503, "Recommendation model unavailable.")
    return result
