import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(dotenv_path=ENV_FILE)

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    os.getenv("URL_BASE_DATOS", "sqlite:///./strava.db"),
)
if os.getenv("APP_ENV", "development").lower() == "production" and not DATABASE_URL.startswith(
    ("postgresql://", "postgresql+psycopg2://")
):
    raise RuntimeError("APP_ENV=production requiere una base de datos PostgreSQL compartida.")

engine_options = (
    {"connect_args": {"check_same_thread": False}}
    if DATABASE_URL.startswith("sqlite")
    else {}
)
engine = create_engine(DATABASE_URL, **engine_options)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
