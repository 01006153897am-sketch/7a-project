from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database.db import get_db
from backend.models.student import Student
from backend.models.attendance import Attendance
from backend.models.user import User
from backend.routes.auth import get_current_user, require_admin_or_teacher

router = APIRouter(prefix="/attendance", tags=["Attendance"])


class AttendanceRequest(BaseModel):
    qr_code: str
    status: str = "present"


def update_badge(points: int) -> str:
    if points >= 80:
        return "Top Student"
    if points >= 50:
        return "Excellent"
    if points >= 25:
        return "Committed"
    return "Starter"


@router.post("/scan")
def scan_attendance(
    payload: AttendanceRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin_or_teacher)
):
    student = db.query(Student).filter(Student.qr_code == payload.qr_code.strip()).first()
    if not student:
        raise HTTPException(status_code=404, detail="Invalid QR code")
    if not student.is_profile_complete:
        raise HTTPException(status_code=400, detail="Student profile is still pending approval")
    if not student.subscription_active:
        raise HTTPException(status_code=400, detail="Student subscription is inactive")

    owner = db.query(User).filter(User.id == student.user_id).first()

    now = datetime.utcnow()
    today_start = datetime(now.year, now.month, now.day)
    tomorrow_start = today_start + timedelta(days=1)

    already_recorded = db.query(Attendance).filter(
        Attendance.student_id == student.id,
        Attendance.created_at >= today_start,
        Attendance.created_at < tomorrow_start
    ).first()

    if already_recorded:
        raise HTTPException(status_code=400, detail="Attendance already recorded today for this student")

    safe_status = payload.status if payload.status in ["present", "late", "absent"] else "present"

    attendance = Attendance(
        student_id=student.id,
        status=safe_status
    )

    if safe_status == "present":
        student.points += 5
    elif safe_status == "late":
        student.points += 2

    student.badge = update_badge(student.points)

    db.add(attendance)
    db.commit()
    db.refresh(attendance)

    return {
        "message": "Attendance recorded successfully",
        "attendance": {
            "id": attendance.id,
            "student_id": attendance.student_id,
            "status": attendance.status,
            "created_at": attendance.created_at
        },
        "student": {
            "id": student.id,
            "full_name": owner.full_name if owner else "Unknown",
            "grade": student.grade,
            "academic_year": student.academic_year,
            "points": student.points,
            "badge": student.badge
        }
    }


@router.get("/")
def get_attendance(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    records = db.query(Attendance).all()
    students = db.query(Student).all()

    if current_user.role in ["admin", "teacher"]:
        return [
            {
                "id": record.id,
                "student_id": record.student_id,
                "status": record.status,
                "created_at": record.created_at
            }
            for record in records
        ]

    my_student_ids = [student.id for student in students if student.user_id == current_user.id]

    return [
        {
            "id": record.id,
            "student_id": record.student_id,
            "status": record.status,
            "created_at": record.created_at
        }
        for record in records
        if record.student_id in my_student_ids
    ]
