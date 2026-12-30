import os
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

url = os.getenv("SUPABASE_URL")
key = os.getenv("SUPABASE_KEY")

if not url or not key:
    raise ValueError("Supabase URL or Key is missing!")

supabase: Client = create_client(url, key)


def get_user_supabase(access_token: str) -> Client:
    """
    Creates a Supabase client authenticated
    with the logged-in user's access token.
    """

    user_client = create_client(url, key)

    user_client.postgrest.auth(access_token)

    return user_client