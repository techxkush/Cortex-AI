from fastapi import FastAPI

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