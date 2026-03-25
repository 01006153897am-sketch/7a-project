from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from backend.database.db import get_db
from backend.models.user import User
from backend.models.student import Student
from backend.services.qr_service import generate_qr
from backend.routes.auth import require_admin_or_teacher, get_current_user

router = APIRouter(prefix="/students", tags=["Students"])

STAGE_MAP = {
    "prep-1": {"label": "أولى إعدادي", "grade": "إعدادي", "academic_year": "أولى"},
    "prep-2": {"label": "ثانية إعدادي", "grade": "إعدادي", "academic_year": "ثانية"},
    "prep-3": {"label": "ثالثة إعدادي", "grade": "إعدادي", "academic_year": "ثالثة"},
    "sec-1": {"label": "أولى ثانوي", "grade": "ثانوي", "academic_year": "أولى"},
    "sec-2": {"label": "ثانية ثانوي", "grade": "ثانوي", "academic_year": "ثانية"},
    "sec-3": {"label": "ثالثة ثانوي", "grade": "ثانوي", "academic_year": "ثالثة"},
}


def resolve_stage(stage_key: str):
    stage = STAGE_MAP.get(stage_key)
    if not stage:
        raise HTTPException(status_code=400, detail="Invalid stage key")
    return stage


def get_stage_key(student: Student) -> str | None:
    for key, value in STAGE_MAP.items():
        if student.grade == value["grade"] and student.academic_year == value["academic_year"]:
            return key
    return None


def get_stage_label(student: Student) -> str:
    stage_key = get_stage_key(student)
    if stage_key:
        return STAGE_MAP[stage_key]["label"]
    return "غير محدد"


def calculate_final_grade(monthly_grade: int, exam_grade: int) -> int:
    return round((monthly_grade + exam_grade) / 2)


def serialize_student(user: User, student: Student):
    return {
        "id": student.id,
        "user_id": student.user_id,
        "full_name": user.full_name if user else "Unknown",
        "phone": user.phone if user else "Unknown",
        "grade": student.grade,
        "academic_year": student.academic_year,
        "group_name": student.group_name,
        "points": student.points,
        "badge": student.badge,
        "qr_code": student.qr_code,
        "qr_image_path": student.qr_image_path,
        "subscription_active": bool(student.subscription_active),
        "is_profile_complete": bool(student.is_profile_complete),
        "monthly_grade": student.monthly_grade or 0,
        "exam_grade": student.exam_grade or 0,
        "final_grade": student.final_grade or 0,
        "stage_key": get_stage_key(student),
        "stage_label": get_stage_label(student),
    }


class StudentCreate(BaseModel):
    full_name: str = Field(..., min_length=2)
    phone: str = Field(..., min_length=6)
    stage_key: str = Field(..., min_length=3)
    group_name: str = "A"
    subscription_active: bool = False
    monthly_grade: int = Field(default=0, ge=0, le=100)
    exam_grade: int = Field(default=0, ge=0, le=100)


class StudentApprove(BaseModel):
    full_name: str = Field(..., min_length=2)
    stage_key: str = Field(..., min_length=3)
    group_name: str = "A"
    subscription_active: bool = False
    monthly_grade: int = Field(default=0, ge=0, le=100)
    exam_grade: int = Field(default=0, ge=0, le=100)


class StudentGradeUpdate(BaseModel):
    monthly_grade: int = Field(default=0, ge=0, le=100)
    exam_grade: int = Field(default=0, ge=0, le=100)


@router.post("/")
def create_student(
    data: StudentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin_or_teacher)
):
    phone = data.phone.strip()
    stage = resolve_stage(data.stage_key)
    existing_user = db.query(User).filter(User.phone == phone).first()

    if existing_user and existing_user.role != "student":
        raise HTTPException(status_code=400, detail="Phone already used by a non-student account")

    if existing_user:
        user = existing_user
        student = db.query(Student).filter(Student.user_id == user.id).first()
        if student and student.is_profile_complete:
            raise HTTPException(status_code=400, detail="Phone already registered")
    else:
        user = User(
            full_name=data.full_name.strip(),
            phone=phone,
            role="student"
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        student = None

    token = None
    img = None
    if not student or not student.qr_code:
        token, img = generate_qr()

    if not student:
        student = Student(user_id=user.id)
        db.add(student)

    user.full_name = data.full_name.strip()
    student.grade = stage["grade"]
    student.academic_year = stage["academic_year"]
    student.group_name = data.group_name.strip()
    student.subscription_active = 1 if data.subscription_active else 0
    student.is_profile_complete = 1
    student.monthly_grade = data.monthly_grade
    student.exam_grade = data.exam_grade
    student.final_grade = calculate_final_grade(data.monthly_grade, data.exam_grade)

    if token and img:
        student.qr_code = token
        student.qr_image_path = img

    db.commit()
    db.refresh(student)

    return {
        "message": "Student created successfully",
        "student": serialize_student(user, student)
    }


@router.get("/")
def get_students(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    students = db.query(Student).all()
    users = db.query(User).all()
    user_map = {user.id: user for user in users}
    result = [serialize_student(user_map.get(student.user_id), student) for student in students]

    if current_user.role in ["admin", "teacher"]:
        return result

    filtered = [item for item in result if item["user_id"] == current_user.id]
    return filtered


@router.get("/pending")
def get_pending_students(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin_or_teacher)
):
    students = db.query(Student).filter(Student.is_profile_complete == 0).all()
    user_ids = [student.user_id for student in students]
    users = db.query(User).filter(User.id.in_(user_ids)).all() if user_ids else []
    user_map = {user.id: user for user in users}
    return [serialize_student(user_map.get(student.user_id), student) for student in students]


@router.put("/{student_id}/approve")
def approve_student(
    student_id: int,
    data: StudentApprove,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin_or_teacher)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    user = db.query(User).filter(User.id == student.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    stage = resolve_stage(data.stage_key)

    user.full_name = data.full_name.strip()
    student.grade = stage["grade"]
    student.academic_year = stage["academic_year"]
    student.group_name = data.group_name.strip()
    student.subscription_active = 1 if data.subscription_active else 0
    student.is_profile_complete = 1
    student.monthly_grade = data.monthly_grade
    student.exam_grade = data.exam_grade
    student.final_grade = calculate_final_grade(data.monthly_grade, data.exam_grade)

    if not student.qr_code or not student.qr_image_path:
        token, img = generate_qr()
        student.qr_code = token
        student.qr_image_path = img

    db.commit()
    db.refresh(student)

    return {
        "message": "Student approved successfully",
        "student": serialize_student(user, student)
    }


@router.put("/{student_id}/grades")
def update_student_grades(
    student_id: int,
    data: StudentGradeUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin_or_teacher)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    user = db.query(User).filter(User.id == student.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    student.monthly_grade = data.monthly_grade
    student.exam_grade = data.exam_grade
    student.final_grade = calculate_final_grade(data.monthly_grade, data.exam_grade)
    db.commit()
    db.refresh(student)

    return {
        "message": "Grades updated successfully",
        "student": serialize_student(user, student)
    }
