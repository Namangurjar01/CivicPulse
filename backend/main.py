"""CivicPulse - FastAPI Application Entry Point.

This module exposes the FastAPI application instance from `app.main`.
Allows launching via either:
    uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
or
    uvicorn main:app --reload --host 127.0.0.1 --port 8000
"""

from app.main import app

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
