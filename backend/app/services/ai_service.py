import os
import json
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing")

client = genai.Client(api_key=api_key)

MODEL_NAME = "gemini-3.5-flash-lite"


# --------------------------------
# CORTEX SYSTEM INSTRUCTION
# --------------------------------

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
- Use saved memories when relevant.
- Address the user as Kush when appropriate.
- Give clear, useful and honest answers.
- Never pretend to have performed an action you haven't performed.

Memory rules:
- Use saved memories to personalize responses.
- Never invent personal information.
- If a memory conflicts with the user's latest message,
  prioritize the latest message.
- Only mention memories when relevant to the conversation.
"""


# --------------------------------
# MEMORY RETRIEVAL
# --------------------------------

async def retrieve_memories(user_client, user_id: str) -> list:

    try:
        result = (
            user_client.table("memories")
            .select("content, category, importance")
            .eq("user_id", user_id)
            .order("importance", desc=True)
            .limit(30)
            .execute()
        )

        return result.data or []

    except Exception as e:
        print(f"Memory retrieval error: {e}")
        return []


# --------------------------------
# BUILD AI CONTEXT
# --------------------------------

def build_system_instruction(memories: list) -> str:

    if not memories:
        return SYSTEM_INSTRUCTION

    memory_context = "\n".join(
        f"- [{memory['category']}] {memory['content']}"
        for memory in memories
    )

    return f"""
{SYSTEM_INSTRUCTION}

--------------------------------
SAVED USER MEMORIES
--------------------------------

The following information has been saved about the user:

{memory_context}

Use this information whenever relevant.
"""


# --------------------------------
# FORMAT CONVERSATION
# --------------------------------

def format_history(history: list) -> list:

    formatted_history = []

    for message in history:

        role = (
            "model"
            if message["role"] == "assistant"
            else "user"
        )

        formatted_history.append({
            "role": role,
            "parts": [{"text": message["content"]}]
        })

    return formatted_history


# --------------------------------
# NORMAL AI RESPONSE
# --------------------------------

async def generate_response(
    history: list,
    user_client=None,
    user_id: str = None
) -> str:

    memories = []

    if user_client and user_id:
        memories = await retrieve_memories(
            user_client,
            user_id
        )

    system_instruction = build_system_instruction(memories)

    response = await client.aio.models.generate_content(
        model=MODEL_NAME,
        contents=format_history(history),
        config=types.GenerateContentConfig(
            system_instruction=system_instruction
        )
    )

    return response.text or "I couldn't generate a response."


# --------------------------------
# STREAMING AI RESPONSE
# --------------------------------

async def generate_response_stream(
    history: list,
    user_client=None,
    user_id: str = None
):

    memories = []

    if user_client and user_id:
        memories = await retrieve_memories(
            user_client,
            user_id
        )

    system_instruction = build_system_instruction(memories)

    stream = await client.aio.models.generate_content_stream(
        model=MODEL_NAME,
        contents=format_history(history),
        config=types.GenerateContentConfig(
            system_instruction=system_instruction
        )
    )

    async for chunk in stream:

        if chunk.text:
            yield chunk.text


# --------------------------------
# AUTOMATIC MEMORY EXTRACTION
# --------------------------------

async def extract_memories(history: list) -> list:

    conversation = "\n".join(
        f'{message["role"]}: {message["content"]}'
        for message in history
        if message["role"] == "user"
    )

    if not conversation.strip():
        return []

    prompt = f"""
    Analyse the following conversation and extract useful,
    long-term information about the user.

    CONVERSATION:
    {conversation}

    MEMORY CATEGORIES:
    1. personal
    2. project
    3. preference

    RULES:
    - Extract only meaningful, potentially useful information.
    - Ignore greetings, random questions and temporary information.
    - Do not invent or assume facts.
    - Do not extract information from assistant messages.
    - Avoid saving sensitive personal information.
    - Avoid duplicate memories within the extracted results.
    - Importance must be an integer between 1 and 5.
    - If there is no useful information, return an empty list.

    Return ONLY valid JSON in this exact format:

    {{
        "memories": [
            {{
                "content": "User is building CORTEX using Next.js and FastAPI.",
                "category": "project",
                "importance": 5
            }}
        ]
    }}
    """

    try:

        response = await client.aio.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json"
            )
        )

        result = json.loads(
            response.text or '{"memories": []}'
        )

        memories = result.get("memories", [])

        valid_memories = []

        for memory in memories:

            if not isinstance(memory, dict):
                continue

            content = memory.get("content")
            category = memory.get("category")
            importance = memory.get("importance")

            if (
                isinstance(content, str)
                and content.strip()
                and category in [
                    "personal",
                    "project",
                    "preference"
                ]
                and isinstance(importance, int)
                and not isinstance(importance, bool)
                and 1 <= importance <= 5
            ):

                valid_memories.append({
                    "content": content.strip(),
                    "category": category,
                    "importance": importance
                })

        return valid_memories

    except Exception as e:

        print(f"Memory extraction error: {e}")

        return []
