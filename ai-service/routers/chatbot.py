from fastapi import APIRouter
from pydantic import BaseModel, Field
from services.nlp_chatbot import chatbot_service

router = APIRouter()


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


@router.post("/chat")
def chat(req: ChatRequest):
    return {"reply": chatbot_service.process_message(req.message)}
