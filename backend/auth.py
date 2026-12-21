# Ключ доступа к API: фронт присылает его заголовком X-Api-Key, бекенд сверяет.
import os
import sys
from secrets import compare_digest

from fastapi import Header, HTTPException

API_KEY_HEADER = "X-Api-Key"
DEV_API_KEY = "cabinet-dev-key"

API_KEY = os.environ.get("API_KEY", DEV_API_KEY)

if API_KEY == DEV_API_KEY:
    print("WARNING: API_KEY не задан, используется dev-ключ. На сервере задайте API_KEY.", file=sys.stderr)
elif not API_KEY:
    print("WARNING: API_KEY пуст — доступ к API без ключа.", file=sys.stderr)


async def require_api_key(x_api_key: str | None = Header(default=None, alias=API_KEY_HEADER)):
    # Пустой API_KEY — сознательно выключенная проверка (локальная отладка).
    if not API_KEY:
        return
    if x_api_key is None or not compare_digest(x_api_key, API_KEY):
        raise HTTPException(status_code=401, detail="invalid or missing api key")
