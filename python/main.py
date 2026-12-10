"""Launch the SmartPrep FastAPI backend (python/backend/api.py).

Usage (from the python/ directory):
    python main.py            # http://127.0.0.1:8000/docs
"""
import uvicorn

if __name__ == "__main__":
    uvicorn.run("backend.api:app", host="127.0.0.1", port=8000, reload=False)
