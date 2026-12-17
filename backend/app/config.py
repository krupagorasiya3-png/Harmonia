from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "Project Harmonia"
    APP_VERSION: str = "1.0.0"
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'backend' / 'harmonia.db').as_posix()}"
    SECRET_KEY: str = "harmonia-dev-secret-key-change-in-production-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"

    # AI / LLM Configuration
    LLM_PROVIDER: str = ""
    GEMINI_API_KEY: str = ""
    GEMINI_API_KEYS: str = ""
    GEMINI_API_KEY_1: str = ""
    GEMINI_API_KEY_2: str = ""
    GEMINI_API_KEY_3: str = ""
    GEMINI_API_KEY_4: str = ""
    GEMINI_API_KEY_5: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # Optional FCM
    FCM_CREDENTIALS_PATH: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def gemini_api_keys_list(self) -> List[str]:
        raw_sources = [
            self.GEMINI_API_KEY,
            self.GEMINI_API_KEYS,
            self.GEMINI_API_KEY_1,
            self.GEMINI_API_KEY_2,
            self.GEMINI_API_KEY_3,
            self.GEMINI_API_KEY_4,
            self.GEMINI_API_KEY_5,
        ]
        seen = set()
        keys: List[str] = []
        for src in raw_sources:
            if not src:
                continue
            for part in src.split(","):
                k = part.strip()
                if k and k not in seen:
                    seen.add(k)
                    keys.append(k)
        return keys

    @property
    def has_real_llm(self) -> bool:
        provider = (self.LLM_PROVIDER or "").strip().lower()
        if provider == "gemini" and self.gemini_api_keys_list:
            return True
        if provider == "openai" and self.OPENAI_API_KEY.strip():
            return True
        if not provider and (self.gemini_api_keys_list or self.OPENAI_API_KEY.strip()):
            return True
        return False


@lru_cache
def get_settings() -> Settings:
    return Settings()
