# Идемпотентный сид: таблицы создаются, данные заливаются один раз.
# Реквизиты и адрес — случайные вымышленные значения (по требованию заказчика).
import json
import pathlib
import random

from sqlalchemy import func, select

from db import Base, SessionLocal, engine
import models

DATA = pathlib.Path(__file__).resolve().parent / "public" / "data" / "order.json"


def random_payer() -> dict:
    r = random.Random()
    name = "ООО «{}-{}»".format(
        r.choice(["Вектор", "Гранит", "Люмен", "Орион", "Сапфир", "Титан"]),
        r.choice(["Снаб", "Трейд", "Логистик", "Опт", "Сервис"]),
    )
    inn = str(r.randint(1, 9)) + "".join(str(r.randint(0, 9)) for _ in range(9))
    kpp = "".join(str(r.randint(0, 9)) for _ in range(9))
    address = "г. {}, ул. {}, д. {}".format(
        r.choice(["Москва", "Казань", "Екатеринбург", "Новосибирск", "Самара"]),
        r.choice(["Заводская", "Складская", "Промышленная", "Торговая", "Центральная"]),
        r.randint(1, 90),
    )
    email = "buyer{}@example.com".format(r.randint(100, 999))
    return {
        "name": name, "inn": inn, "kpp": kpp, "address": address, "email": email,
        "note": "Вымышленные учебные реквизиты. Не для реальных платежей.",
    }


def seed() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        if s.scalar(select(func.count()).select_from(models.Order)) > 0:
            return
        # Позиции, счёт и суммы — из оригинального учебного JSON (сходимость сохраняется),
        # реквизиты подставляем случайные.
        src = json.loads(DATA.read_text(encoding="utf-8"))
        payer = models.Payer(**random_payer())
        s.add(payer)
        s.flush()
        order = models.Order(
            number=src["number"], payment_status=src["paymentStatus"], currency=src["currency"],
            total_kopecks=src["totalKopecks"], processed_count=src["processedCount"],
            total_count=src["totalCount"], invoice_number=src["invoice"]["number"],
            invoice_filename=src["invoice"]["filename"], invoice_note=src["invoice"]["note"],
            payer_id=payer.id,
        )
        s.add(order)
        s.flush()
        for it in src["items"]:
            s.add(models.OrderItem(
                order_id=order.id, position=it["id"], client_name=it["clientName"],
                supplier_name=it["supplierName"], supplier_sku=it["supplierSku"],
                quantity=it["quantity"], unit=it["unit"],
                unit_price_kopecks=it["unitPriceKopecks"], line_total_kopecks=it["lineTotalKopecks"],
                shipping_eta=it["shippingEta"], status=it["status"],
            ))
        s.commit()