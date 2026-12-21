from typing import Optional
from sqlalchemy import BigInteger, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from db import Base


class Payer(Base):
    __tablename__ = "payers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    inn: Mapped[str]
    kpp: Mapped[str]
    address: Mapped[str]
    email: Mapped[str]
    note: Mapped[str]


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str]
    payment_status: Mapped[str]
    currency: Mapped[str]
    total_kopecks: Mapped[int] = mapped_column(BigInteger)
    processed_count: Mapped[int]
    total_count: Mapped[int]
    invoice_number: Mapped[str]
    invoice_filename: Mapped[str]
    invoice_note: Mapped[str]
    payer_id: Mapped[int] = mapped_column(ForeignKey("payers.id"))
    payer: Mapped[Payer] = relationship()
    items: Mapped[list["OrderItem"]] = relationship(order_by="OrderItem.position")


class OrderItem(Base):
    __tablename__ = "order_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    position: Mapped[int]
    client_name: Mapped[str]
    supplier_name: Mapped[Optional[str]]
    supplier_sku: Mapped[Optional[str]]
    quantity: Mapped[int]
    unit: Mapped[str]
    unit_price_kopecks: Mapped[Optional[int]] = mapped_column(BigInteger)
    line_total_kopecks: Mapped[Optional[int]] = mapped_column(BigInteger)
    shipping_eta: Mapped[Optional[str]]
    status: Mapped[str]