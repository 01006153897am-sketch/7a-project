from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.database.db import get_db
from backend.models.user import User
from backend.models.student import Student
from backend.models.otp_code import OTPCode
from backend.services.qr_service import generate_qr
from backend.services.auth_service import (
    create_access_token,
    decode_access_token,
    generate_otp_code
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2)
    phone: str = Field(..., min_length=6)
    role: str = "student"


class SendOTPRequest(BaseModel):
    phone: str = Field(..., min_length=6)


class VerifyOTPRequest(BaseModel):
    phone: str = Field(..., min_length=6)
    code: str = Field(..., min_length=4, max_length=6)


@router.post("/register")
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.phone == payload.phone.strip()).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Phone already registered")

    safe_role = payload.role if payload.role in ["admin", "teacher", "student"] else "student"

    user = User(
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip(),
        role=safe_role
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "message": "User registered successfully",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "phone": user.phone,
            "role": user.role
        }
    }


@router.post("/send-otp")
def send_otp(payload: SendOTPRequest, db: Session = Depends(get_db)):
    phone = payload.phone.strip()

    user = db.query(User).filter(User.phone == phone).first()
    created_pending_student = False
    if not user:
        user = User(
            full_name=f"طالب جديد {phone[-4:]}",
            phone=phone,
            role="student"
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        created_pending_student = True

        token, img = generate_qr()
        student = Student(
            user_id=user.id,
            grade="",
            academic_year="",
            group_name="A",
            qr_code=token,
            qr_image_path=img,
            subscription_active=0,
            is_profile_complete=0,
            monthly_grade=0,
            exam_grade=0,
            final_grade=0
        )
        db.add(student)
        db.commit()

    # امسح أي أكواد قديمة لنفس الرقم
    db.query(OTPCode).filter(OTPCode.phone == phone).delete()

    code = generate_otp_code()
    expires_at = datetime.utcnow() + timedelta(minutes=5)

    otp = OTPCode(
        phone=phone,
        code=code,
        expires_at=expires_at
    )

    db.add(otp)
    db.commit()

    # للتجربة فقط
    print("=" * 50)
    print(f"OTP for {phone}: {code}")
    print(f"Expires at: {expires_at}")
    print("=" * 50)

    return {
        "message": "OTP sent successfully",
        "dev_note": "For now, check the terminal to get the OTP code.",
        "is_new_user": created_pending_student
    }


@router.post("/verify-otp")
def verify_otp(payload: VerifyOTPRequest, db: Session = Depends(get_db)):
    phone = payload.phone.strip()
    code = payload.code.strip()

    user = db.query(User).filter(User.phone == phone).first()
    if not user:
        raise HTTPException(status_code=404, detail="Phone is not registered")

    otp = db.query(OTPCode).filter(
        OTPCode.phone == phone,
        OTPCode.code == code
    ).first()

    if not otp:
        raise HTTPException(status_code=401, detail="Invalid OTP code")

    if datetime.utcnow() > otp.expires_at:
        db.delete(otp)
        db.commit()
        raise HTTPException(status_code=401, detail="OTP code expired")

    token = create_access_token({
        "user_id": user.id,
        "phone": user.phone,
        "role": user.role
    })

    db.delete(otp)
    db.commit()

    return {
        "message": "OTP verified successfully",
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "phone": user.phone,
            "role": user.role
        }
    }


def get_current_user(
    authorization: str = Header(default=None),
    db: Session = Depends(get_db)
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")

    token = authorization.split(" ")[1]
    payload = decode_access_token(token)

    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user


def require_admin_or_teacher(current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "teacher"]:
        raise HTTPException(status_code=403, detail="Only admin or teacher can perform this action")
    return current_user


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "phone": current_user.phone,
        "role": current_user.role
    }
