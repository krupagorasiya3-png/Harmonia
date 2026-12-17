"""
One-shot script to verify the configured DATABASE_URL (e.g. Supabase PostgreSQL),
create all relational tables, and seed demonstration data idempotently.

Usage:
  backend\\.venv\\Scripts\\python.exe -m backend.app.init_supabase
"""
from sqlalchemy import inspect, text

from .database import Base, SessionLocal, engine, DATABASE_URL
from . import models  # noqa: F401 - ensures all SQLAlchemy models are registered
from .seed import seed_demo_data


def main() -> None:
    masked_url = DATABASE_URL
    if "@" in masked_url and "://" in masked_url:
        scheme, rest = masked_url.split("://", 1)
        creds, host = rest.split("@", 1)
        user_part = creds.split(":", 1)[0]
        masked_url = f"{scheme}://{user_part}:****@{host}"

    print(f"Connecting to: {masked_url}")
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    print("Database connection verified.")

    print("Creating tables if not present...")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()

    inspector = inspect(engine)
    tables = sorted(inspector.get_table_names())
    print(f"Success! {len(tables)} tables ready in database:")
    for t in tables:
        print(f"  - {t}")


if __name__ == "__main__":
    main()
