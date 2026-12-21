# Простой бекенд: FastAPI + SQLAlchemy + Postgres. Отдаёт API и тот же статический фронтенд.
import os

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import API_KEY_HEADER, require_api_key
from db import get_db
import models
from seed import seed

app = FastAPI(title="Cabinet backend")

# Ключ в заголовке — предзапрос OPTIONS, поэтому при раздельном хостинге фронта и бекенда
# нужно явно разрешить происхождение фронта. Пусто => same-origin, CORS не нужен.
cors_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
if cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=[API_KEY_HEADER, "Content-Type"],
    )

seed()


@app.get("/api/health", dependencies=[Depends(require_api_key)])
def health(db: Session = Depends(get_db)):
    db.execute(select(1))
    return {"ok": True}


@app.get("/api/order", dependencies=[Depends(require_api_key)])
def get_order(db: Session = Depends(get_db)):
    o = db.scalars(select(models.Order).order_by(models.Order.id).limit(1)).first()
    if o is None:
        raise HTTPException(status_code=404, detail="no order")
    return {
        "number": o.number,
        "paymentStatus": o.payment_status,
        "processedCount": o.processed_count,
        "totalCount": o.total_count,
        "currency": o.currency,
        "totalKopecks": o.total_kopecks,
        "payer": {
            "name": o.payer.name, "inn": o.payer.inn, "kpp": o.payer.kpp,
            "address": o.payer.address, "email": o.payer.email, "note": o.payer.note,
        },
        "invoice": {
            "number": o.invoice_number, "filename": o.invoice_filename,
            "note": o.invoice_note, "isTraining": True,
        },
        "items": [
            {
                "id": it.position, "clientName": it.client_name, "supplierName": it.supplier_name,
                "supplierSku": it.supplier_sku, "quantity": it.quantity, "unit": it.unit,
                "unitPriceKopecks": it.unit_price_kopecks, "lineTotalKopecks": it.line_total_kopecks,
                "shippingEta": it.shipping_eta, "status": it.status,
            }
            for it in o.items
        ],
    }


@app.post("/api/order/pay", dependencies=[Depends(require_api_key)])
def pay(db: Session = Depends(get_db)):
    o = db.scalars(select(models.Order).order_by(models.Order.id).limit(1)).first()
    if o is None:
        raise HTTPException(status_code=404, detail="no order")
    o.payment_status = "paid"
    db.commit()
    return {"ok": True, "paymentStatus": o.payment_status}


# Статический фронтенд (html=True отдаёт index.html на /). API-маршруты объявлены выше mount.
app.mount("/", StaticFiles(directory="public", html=True), name="static")