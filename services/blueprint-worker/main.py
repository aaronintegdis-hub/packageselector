from fastapi import FastAPI

app = FastAPI(title="Blueprint Worker")

@app.get("/")
async def root():
    return {"status": "ok", "service": "blueprint-worker"}
