import os
from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_PATH = BASE_DIR / "7a.db"


def normalize_database_url(database_url: str) -> str:
    if database_url.startswith("postgres://"):
        return database_url.replace("postgres://", "postgresql+psycopg2://", 1)
    return database_url


DATABASE_URL = normalize_database_url(
    os.getenv("DATABASE_URL", f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}")
)

engine_kwargs = {"pool_pre_ping": True}

if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(DATABASE_URL, **engine_kwargs)

SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)

Base = declarative_base()


def ensure_database_schema():
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    if "students" not in tables:
        return

    student_columns = {column["name"] for column in inspector.get_columns("students")}
    alter_statements = []

    if "subscription_active" not in student_columns:
        alter_statements.append("ALTER TABLE students ADD COLUMN subscription_active INTEGER DEFAULT 0")
    if "is_profile_complete" not in student_columns:
        alter_statements.append("ALTER TABLE students ADD COLUMN is_profile_complete INTEGER DEFAULT 0")
    if "monthly_grade" not in student_columns:
        alter_statements.append("ALTER TABLE students ADD COLUMN monthly_grade INTEGER DEFAULT 0")
    if "exam_grade" not in student_columns:
        alter_statements.append("ALTER TABLE students ADD COLUMN exam_grade INTEGER DEFAULT 0")
    if "final_grade" not in student_columns:
        alter_statements.append("ALTER TABLE students ADD COLUMN final_grade INTEGER DEFAULT 0")

    if not alter_statements:
        return

    with engine.begin() as connection:
        for statement in alter_statements:
            connection.execute(text(statement))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
