import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.database.db import BASE_DIR, ensure_database_schema
from backend.routes import auth, students, attendance

from backend.models.user import User
from backend.models.student import Student
from backend.models.attendance import Attendance
from backend.models.otp_code import OTPCode

app = FastAPI(
    title="7A Education Center API",
    version="1.0.0"
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*")
allowed_origins = ["*"] if cors_origins_env.strip() == "*" else [
    origin.strip() for origin in cors_origins_env.split(",") if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ensure_database_schema()

app.include_router(auth.router)
app.include_router(students.router)
app.include_router(attendance.router)

assets_dir = BASE_DIR / "assets"
frontend_dir = BASE_DIR / "frontend"

if assets_dir.exists():
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

if frontend_dir.exists():
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
