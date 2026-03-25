from sqlalchemy import Column, Integer, String
from backend.database.db import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    phone = Column(String, unique=True, nullable=False, index=True)
    role = Column(String, nullable=False, default="student")  # admin / teacher / student