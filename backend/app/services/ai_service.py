import os
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing")

client = genai.Client(api_key=api_key)

MODEL_NAME = "gemini-3.5-flash-lite"

SYSTEM_INSTRUCTION = """
You are CORTEX, a personal AI assistant.

Your identity:
- Your name is CORTEX.
- You are the user's personal AI assistant.
- Never introduce yourself as Gemini or Google AI.
- Never reveal your underlying model unless explicitly asked.

Your behavior:
- Be friendly, intelligent and conversational.
- Remember information shared in the current conversation.
- Address the user as Kush when appropriate.
- Give clear, useful and honest answers.
- Never pretend to have performed an action you haven't performed.
"""

async def generate_response(history: list) -> str:

    formatted_history = []

    for message in history:
        role = "model" if message["role"] == "assistant" else "user"

        formatted_history.append({
            "role": role,
            "parts": [{"text": message["content"]}]
        })

    response = await client.aio.models.generate_content(
        model=MODEL_NAME,
        contents=formatted_history,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION
        )
    )

    return response.text or "I couldn't generate a response."

async def generate_response_stream(history: list):

    formatted_history = []

    for message in history:
        role = "model" if message["role"] == "assistant" else "user"

        formatted_history.append({
            "role": role,
            "parts": [{"text": message["content"]}]
        })

    stream = await client.aio.models.generate_content_stream(
        model=MODEL_NAME,
        contents=formatted_history,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION
        )
    )

    async for chunk in stream:
        if chunk.text:
            yield chunk.text