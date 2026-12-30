import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from environment variables")

client = genai.Client(api_key=api_key)

MODEL_NAME = "gemini-3.5-flash-lite"


async def generate_response(history: list[dict]) -> str:
    contents = []

    for message in history:
        role = "model" if message["role"] == "assistant" else "user"

        contents.append({
            "role": role,
            "parts": [{"text": message["content"]}]
        })

    response = await client.aio.models.generate_content(
        model=MODEL_NAME,
        contents=contents
    )

    return response.text or "I couldn't generate a response."
