"""Single modular FastAPI entry point for SmartPrep AI and ML Studio."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .smartprep.router import router as smartprep_router
from .ml_studio.router import router as ml_router

app = FastAPI(title="SmartPrep AI & ML Studio API", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)
app.include_router(smartprep_router)
app.include_router(ml_router)


@app.get("/api/health")
def health():
    return {"status": "healthy", "service": "smartprep-ml-platform", "version": "3.0.0"}
