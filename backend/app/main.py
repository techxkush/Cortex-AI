from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from app.services.ai_service import generate_response

class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    history: list[Message]

app = FastAPI(
    title="CORTEX API",
    description="Intelligent Personal AI Operating System",
    version="1.0.0"
)


@app.get("/")
async def root():
    return {
        "message": "CORTEX API is running!",
        "status": "online"
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "CORTEX Backend"
    }

from app.core.supabase import supabase

@app.get("/test-db")
async def test_db():
    try:
        supabase.auth.get_session()
        return {
            "status": "connected",
            "message": "Supabase client initialized successfully"
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e)
        }

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/chat")
async def chat(request: ChatRequest):
    try:
        response = await generate_response(
            [message.model_dump() for message in request.history]
        )

        return {
            "success": True,
            "response": response
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )