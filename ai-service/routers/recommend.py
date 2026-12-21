from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from services.recommendation_engine import engine

router = APIRouter()


class RecommendRequest(BaseModel):
    purpose: Literal["Family", "Commute", "City", "Performance", "Offroad", "Luxury"]
    budget_range: Literal["Low", "Medium", "High", "Low-Medium", "Medium-High", "Mid"]
    fuel_type: Literal["Petrol", "Diesel", "CNG", "Hybrid", "Electric"]
    seatingCapacity: int = Field(ge=2, le=9)


@router.post("/recommend")
def get_recommendations(req: RecommendRequest):
    result = engine.recommend(req.purpose, req.budget_range, req.fuel_type, req.seatingCapacity)
    if "error" in result:
        raise HTTPException(503, "Recommendation model unavailable.")
    return result
