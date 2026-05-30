import uuid as _uuid
from datetime import datetime

from app.core.tz import MSK
from typing import Any

import uuid6
from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import TypeDecorator

from app.core.enums import (
    Gender, UserRole, UserStatus, MembershipStatus, BookingStatus,
    ClassStatus, PTSessionStatus, PaymentType, BonusReason,
    SalaryStatus, FreezeStatus, ServicePurchaseStatus,
    NotificationType, NotificationPriority,
)


class MoscowDateTime(TypeDecorator):
    """TIMESTAMPTZ that always returns Moscow-aware datetimes on read."""
    impl = DateTime
    cache_ok = True

    def __init__(self):
        super().__init__(timezone=True)

    def process_result_value(self, value, dialect):
        if value is not None:
            if value.tzinfo is not None:
                return value.astimezone(MSK)
            return value.replace(tzinfo=MSK)
        return value


class StringEnum(TypeDecorator):
    """
    Stores a str-enum as a plain VARCHAR but converts back to the
    Python enum on read.
    """
    impl = String
    cache_ok = True

    def __init__(self, enum_class, length: int = 50):
        super().__init__(length)
        self.enum_class = enum_class

    def process_bind_param(self, value: Any, dialect) -> str | None:
        if value is None:
            return None
        if isinstance(value, self.enum_class):
            return value.value
        return str(value)

    def process_result_value(self, value: Any, dialect):
        if value is None:
            return None
        return self.enum_class(value)


class Base(DeclarativeBase):
    type_annotation_map = {
        Gender: StringEnum(Gender, 20),
        UserRole: StringEnum(UserRole, 20),
        UserStatus: StringEnum(UserStatus, 20),
        MembershipStatus: StringEnum(MembershipStatus, 20),
        BookingStatus: StringEnum(BookingStatus, 20),
        ClassStatus: StringEnum(ClassStatus, 20),
        PTSessionStatus: StringEnum(PTSessionStatus, 20),
        PaymentType: StringEnum(PaymentType, 50),
        BonusReason: StringEnum(BonusReason, 50),
        SalaryStatus: StringEnum(SalaryStatus, 20),
        FreezeStatus: StringEnum(FreezeStatus, 20),
        ServicePurchaseStatus: StringEnum(ServicePurchaseStatus, 20),
        NotificationType: StringEnum(NotificationType, 50),
        NotificationPriority: StringEnum(NotificationPriority, 20),
    }


class UUIDMixin:
    id: Mapped[_uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid6.uuid7,
    )


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        MoscowDateTime(),
        default=lambda: datetime.now(MSK),
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        MoscowDateTime(),
        default=lambda: datetime.now(MSK),
        server_default=func.now(),
        onupdate=lambda: datetime.now(MSK),
    )


class SoftDeleteMixin:
    deleted_at: Mapped[datetime | None] = mapped_column(
        MoscowDateTime(),
        default=None,
        nullable=True,
    )