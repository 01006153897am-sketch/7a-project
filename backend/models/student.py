from sqlalchemy import Column, Integer, String, ForeignKey
from backend.database.db import Base


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))

    grade = Column(String)  # اعدادي / ثانوي
    academic_year = Column(String)  # اولى / ثانية / ثالثة
    group_name = Column(String, default="A")

    points = Column(Integer, default=0)
    badge = Column(String, default="Starter")
    subscription_active = Column(Integer, default=0)
    is_profile_complete = Column(Integer, default=0)
    monthly_grade = Column(Integer, default=0)
    exam_grade = Column(Integer, default=0)
    final_grade = Column(Integer, default=0)

    qr_code = Column(String, unique=True)
    qr_image_path = Column(String)
