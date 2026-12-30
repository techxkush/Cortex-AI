from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Literal

from app.core.supabase import supabase, get_user_supabase
from app.services.ai_service import (
    generate_response,
    generate_response_stream
)


# --------------------------------
# APP CONFIGURATION
# --------------------------------

app = FastAPI(
    title="CORTEX API",
    description="Intelligent Personal AI Operating System",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()


# --------------------------------
# REQUEST MODELS
# --------------------------------

class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    history: list[Message]


class ConversationCreate(BaseModel):
    title: str


class MessageCreate(BaseModel):
    role: Literal["user", "assistant"]
    content: str


# --------------------------------
# AUTHENTICATION
# --------------------------------

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    try:
        user_client = get_user_supabase(token)

        response = user_client.auth.get_user(token)

        if not response.user:
            raise HTTPException(
                status_code=401,
                detail="Invalid authentication token"
            )

        return {
            "id": response.user.id,
            "client": user_client
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Authentication failed"
        )


# --------------------------------
# BASIC ROUTES
# --------------------------------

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


# --------------------------------
# PROFILE API
# --------------------------------

@app.post("/profile")
async def create_profile(
    current_user: dict = Depends(get_current_user)
):
    try:
        user_client = current_user["client"]
        user_id = current_user["id"]

        result = user_client.table("profiles").upsert(
            {
                "id": user_id,
                "full_name": "CORTEX User"
            },
            on_conflict="id"
        ).execute()

        return {
            "success": True,
            "profile": result.data
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# --------------------------------
# CONVERSATION APIs
# --------------------------------

# CREATE CONVERSATION

@app.post("/conversations")
async def create_conversation(
    request: ConversationCreate,
    current_user: dict = Depends(get_current_user)
):
    try:
        user_client = current_user["client"]
        user_id = current_user["id"]

        result = user_client.table("conversations").insert({
            "user_id": user_id,
            "title": request.title
        }).execute()

        return {
            "success": True,
            "conversation": result.data[0]
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# FETCH ALL CONVERSATIONS

@app.get("/conversations")
async def get_conversations(
    current_user: dict = Depends(get_current_user)
):
    try:
        user_client = current_user["client"]
        user_id = current_user["id"]

        result = (
            user_client.table("conversations")
            .select("id, title, updated_at")
            .eq("user_id", user_id)
            .order("updated_at", desc=True)
            .execute()
        )

        return {
            "success": True,
            "conversations": result.data
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# DELETE CONVERSATION

@app.delete("/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user)
):
    try:
        user_client = current_user["client"]
        user_id = current_user["id"]

        result = (
            user_client.table("conversations")
            .delete()
            .eq("id", conversation_id)
            .eq("user_id", user_id)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found"
            )

        return {
            "success": True,
            "message": "Conversation deleted successfully"
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# --------------------------------
# MESSAGE APIs
# --------------------------------

# FETCH MESSAGES

@app.get("/conversations/{conversation_id}/messages")
async def get_messages(
    conversation_id: str,
    current_user: dict = Depends(get_current_user)
):
    try:
        user_client = current_user["client"]

        result = (
            user_client.table("messages")
            .select("id, role, content, created_at")
            .eq("conversation_id", conversation_id)
            .order("created_at", desc=False)
            .execute()
        )

        return {
            "success": True,
            "messages": result.data
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# SAVE MESSAGE

@app.post("/conversations/{conversation_id}/messages")
async def save_message(
    conversation_id: str,
    request: MessageCreate,
    current_user: dict = Depends(get_current_user)
):
    try:
        user_client = current_user["client"]

        result = user_client.table("messages").insert({
            "conversation_id": conversation_id,
            "role": request.role,
            "content": request.content
        }).execute()

        # Update conversation timestamp
        user_client.table("conversations").update({
            "updated_at": "now()"
        }).eq(
            "id", conversation_id
        ).execute()

        return {
            "success": True,
            "message": result.data[0]
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# --------------------------------
# AI CHAT API
# --------------------------------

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


# --------------------------------
# AI CHAT STREAMING API
# --------------------------------

@app.post("/chat/stream")
async def chat_stream(request: ChatRequest):

    async def response_generator():

        try:
            history = [
                message.model_dump()
                for message in request.history
            ]

            async for chunk in generate_response_stream(history):
                yield chunk

        except Exception:
            yield "\n[CORTEX_ERROR] Something went wrong while generating the response."

    return StreamingResponse(
        response_generator(),
        media_type="text/plain",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )