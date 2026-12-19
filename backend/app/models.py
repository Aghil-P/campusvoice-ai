from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Teacher(Base):
    """A dashboard user. Admins manage everything; teachers see only the students of classes they tutor."""

    __tablename__ = "teachers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str | None] = mapped_column(String(150), unique=True)
    staff_id: Mapped[str | None] = mapped_column(String(30), unique=True)  # login ID, e.g. SNDP-T001
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(10), default="teacher", server_default="teacher")  # "admin" | "teacher"
    department: Mapped[str | None] = mapped_column(String(100))
    designation: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str | None] = mapped_column(String(20))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")

    classes: Mapped[list["ClassGroup"]] = relationship(back_populates="tutor", order_by="ClassGroup.name")

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"


class ClassGroup(Base):
    """A class (programme + semester batch), e.g. "BCA - Semester 5", with one class tutor."""

    __tablename__ = "classes"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    programme: Mapped[str] = mapped_column(String(100))  # e.g. "BCA", "MSW"
    department: Mapped[str] = mapped_column(String(100))
    semester: Mapped[int] = mapped_column(Integer)
    batch: Mapped[str | None] = mapped_column(String(20))  # e.g. "2024-28"
    tutor_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"))

    tutor: Mapped[Teacher | None] = relationship(back_populates="classes")
    students: Mapped[list["Student"]] = relationship(back_populates="class_group")


class Student(Base):
    __tablename__ = "students"
    id: Mapped[int] = mapped_column(primary_key=True)
    roll_no: Mapped[str] = mapped_column(String(30), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    department: Mapped[str] = mapped_column(String(100))
    semester: Mapped[int] = mapped_column(Integer)
    email: Mapped[str | None] = mapped_column(String(150))
    phone: Mapped[str | None] = mapped_column(String(20))  # E.164, e.g. +919876543210
    parent_name: Mapped[str | None] = mapped_column(String(100))
    parent_phone: Mapped[str | None] = mapped_column(String(20))
    cgpa: Mapped[float | None] = mapped_column(Float)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), index=True)

    class_group: Mapped[ClassGroup | None] = relationship(back_populates="students")
    attendance: Mapped[list["Attendance"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    fees: Mapped[list["Fee"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    calls: Mapped[list["Call"]] = relationship(back_populates="student", cascade="all, delete-orphan")

    @property
    def overall_attendance(self) -> float | None:
        total = sum(a.total_classes for a in self.attendance)
        attended = sum(a.attended_classes for a in self.attendance)
        return round(attended * 100 / total, 1) if total else None

    @property
    def pending_fee(self) -> float:
        return sum(f.pending for f in self.fees)


class Attendance(Base):
    """Subject-wise attendance summary for a student."""

    __tablename__ = "attendance"
    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"))
    subject: Mapped[str] = mapped_column(String(100))
    total_classes: Mapped[int] = mapped_column(Integer, default=0)
    attended_classes: Mapped[int] = mapped_column(Integer, default=0)

    student: Mapped[Student] = relationship(back_populates="attendance")

    @property
    def percentage(self) -> float:
        return round(self.attended_classes * 100 / self.total_classes, 1) if self.total_classes else 0.0


class Fee(Base):
    __tablename__ = "fees"
    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"))
    description: Mapped[str] = mapped_column(String(150))
    amount: Mapped[float] = mapped_column(Float)
    paid_amount: Mapped[float] = mapped_column(Float, default=0)
    due_date: Mapped[date] = mapped_column(Date)

    student: Mapped[Student] = relationship(back_populates="fees")

    @property
    def pending(self) -> float:
        return max(self.amount - self.paid_amount, 0)


class AutomationRule(Base):
    __tablename__ = "automation_rules"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(150))
    rule_type: Mapped[str] = mapped_column(String(30))  # "low_attendance" | "fee_due"
    threshold: Mapped[float] = mapped_column(Float)  # attendance % or days before due date
    target: Mapped[str] = mapped_column(String(10), default="parent")  # "student" | "parent"
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    last_run_at: Mapped[datetime | None] = mapped_column(DateTime)


class Campaign(Base):
    __tablename__ = "campaigns"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(150))
    reason: Mapped[str] = mapped_column(String(30))  # "low_attendance" | "fee_due" | "general"
    message: Mapped[str | None] = mapped_column(Text)  # extra info the assistant should convey
    target: Mapped[str] = mapped_column(String(10), default="parent")
    rule_id: Mapped[int | None] = mapped_column(ForeignKey("automation_rules.id", ondelete="SET NULL"))
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    calls: Mapped[list["Call"]] = relationship(back_populates="campaign")


class Call(Base):
    __tablename__ = "calls"
    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"))  # None = unknown caller
    campaign_id: Mapped[int | None] = mapped_column(ForeignKey("campaigns.id", ondelete="SET NULL"))
    direction: Mapped[str] = mapped_column(String(10), default="outbound")  # "outbound" | "inbound"
    vapi_call_id: Mapped[str | None] = mapped_column(String(100), unique=True, index=True)
    reason: Mapped[str] = mapped_column(String(30))  # low_attendance | fee_due | general | inbound
    target: Mapped[str] = mapped_column(String(10))  # "student" | "parent" | "unknown"
    message: Mapped[str | None] = mapped_column(Text)  # extra info the assistant should convey
    phone: Mapped[str] = mapped_column(String(20))
    # queued | ringing | in-progress | ended | failed
    status: Mapped[str] = mapped_column(String(20), default="queued")
    ended_reason: Mapped[str | None] = mapped_column(String(100))
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    transcript: Mapped[str | None] = mapped_column(Text)
    summary: Mapped[str | None] = mapped_column(Text)
    recording_path: Mapped[str | None] = mapped_column(String(255))  # file name in settings.recordings_dir
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime)

    student: Mapped[Student | None] = relationship(back_populates="calls")
    campaign: Mapped[Campaign | None] = relationship(back_populates="calls")


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"
    id: Mapped[int] = mapped_column(primary_key=True)
    filename: Mapped[str] = mapped_column(String(255))
    chunk_count: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
