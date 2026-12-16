from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import (
    ActivityRecord,
    DoctorAppointment,
    HealthReport,
    MedicineReminder,
    MenstrualCycle,
    MoodRecord,
    SleepTracking,
    SymptomRecord,
    User,
)
from ..schemas import (
    AppointmentCreateRequest,
    HealthReportCreateRequest,
    MedicineCreateRequest,
    SymptomCreateRequest,
)
from ..services.pdf_report import build_health_report_pdf

router = APIRouter(prefix="/api/records", tags=["Health Records"])


@router.get("")
def get_health_records(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    symptoms = (
        db.query(SymptomRecord)
        .filter(SymptomRecord.user_id == current_user.id)
        .order_by(SymptomRecord.recorded_date.desc(), SymptomRecord.created_at.desc())
        .all()
    )
    medicines = (
        db.query(MedicineReminder)
        .filter(MedicineReminder.user_id == current_user.id)
        .order_by(MedicineReminder.created_at.desc())
        .all()
    )
    appointments = (
        db.query(DoctorAppointment)
        .filter(DoctorAppointment.user_id == current_user.id)
        .order_by(DoctorAppointment.appointment_date.asc())
        .all()
    )
    reports = (
        db.query(HealthReport)
        .filter(HealthReport.user_id == current_user.id)
        .order_by(HealthReport.created_at.desc())
        .all()
    )

    return {
        "symptoms": [
            {
                "id": s.id,
                "symptom_name": s.symptom_name,
                "severity": s.severity,
                "recorded_date": s.recorded_date.isoformat(),
                "notes": s.notes,
                "is_demo_data": s.is_demo_data,
            }
            for s in symptoms
        ],
        "medicines": [
            {
                "id": m.id,
                "medicine_name": m.medicine_name,
                "dosage": m.dosage,
                "schedule_time": m.schedule_time,
                "frequency": m.frequency,
                "reminder_enabled": m.reminder_enabled,
                "taken_today": m.taken_today,
                "last_taken_at": m.last_taken_at.isoformat() if m.last_taken_at else None,
                "notes": m.notes,
                "is_demo_data": m.is_demo_data,
            }
            for m in medicines
        ],
        "appointments": [
            {
                "id": a.id,
                "doctor_name": a.doctor_name,
                "specialty": a.specialty,
                "appointment_date": a.appointment_date.isoformat(),
                "appointment_time": a.appointment_time,
                "location": a.location,
                "notes": a.notes,
                "status": a.status,
                "is_demo_data": a.is_demo_data,
            }
            for a in appointments
        ],
        "reports": [
            {
                "id": r.id,
                "title": r.title,
                "date_range_start": r.date_range_start.isoformat(),
                "date_range_end": r.date_range_end.isoformat(),
                "summary_snapshot": r.summary_snapshot,
                "created_at": r.created_at.isoformat(),
                "is_demo_data": r.is_demo_data,
            }
            for r in reports
        ],
    }


@router.post("/symptoms")
def create_symptom(
    payload: SymptomCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = SymptomRecord(
        user_id=current_user.id,
        symptom_name=payload.symptom_name.strip(),
        severity=payload.severity,
        recorded_date=payload.recorded_date or date.today(),
        notes=payload.notes,
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"message": "Symptom recorded.", "id": row.id}


@router.delete("/symptoms/{symptom_id}")
def delete_symptom(
    symptom_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(SymptomRecord).filter(SymptomRecord.id == symptom_id, SymptomRecord.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Symptom record not found.")
    db.delete(row)
    db.commit()
    return {"message": "Symptom deleted."}


@router.post("/medicines")
def create_medicine(
    payload: MedicineCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = MedicineReminder(
        user_id=current_user.id,
        medicine_name=payload.medicine_name.strip(),
        dosage=payload.dosage.strip(),
        schedule_time=payload.schedule_time.strip(),
        frequency=payload.frequency.strip(),
        reminder_enabled=payload.reminder_enabled,
        notes=payload.notes,
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"message": "Medicine reminder added.", "id": row.id}


@router.post("/medicines/{medicine_id}/toggle-taken")
def toggle_medicine_taken(
    medicine_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(MedicineReminder).filter(MedicineReminder.id == medicine_id, MedicineReminder.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Medicine record not found.")
    row.taken_today = not row.taken_today
    row.last_taken_at = datetime.now(timezone.utc) if row.taken_today else None
    db.commit()
    return {"id": row.id, "taken_today": row.taken_today}


@router.delete("/medicines/{medicine_id}")
def delete_medicine(
    medicine_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(MedicineReminder).filter(MedicineReminder.id == medicine_id, MedicineReminder.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Medicine record not found.")
    db.delete(row)
    db.commit()
    return {"message": "Medicine deleted."}


@router.post("/appointments")
def create_appointment(
    payload: AppointmentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = DoctorAppointment(
        user_id=current_user.id,
        doctor_name=payload.doctor_name.strip(),
        specialty=payload.specialty,
        appointment_date=payload.appointment_date,
        appointment_time=payload.appointment_time.strip(),
        location=payload.location,
        notes=payload.notes,
        status="upcoming",
        is_demo_data=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"message": "Appointment scheduled.", "id": row.id}


@router.delete("/appointments/{appt_id}")
def delete_appointment(
    appt_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.query(DoctorAppointment).filter(DoctorAppointment.id == appt_id, DoctorAppointment.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Appointment not found.")
    db.delete(row)
    db.commit()
    return {"message": "Appointment deleted."}


@router.post("/reports")
def create_health_report(
    payload: HealthReportCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    end_d = payload.date_range_end or date.today()
    start_d = payload.date_range_start or (end_d - timedelta(days=90))

    cycles_cnt = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == current_user.id).count()
    symptoms_cnt = db.query(SymptomRecord).filter(
        SymptomRecord.user_id == current_user.id,
        SymptomRecord.recorded_date >= start_d,
        SymptomRecord.recorded_date <= end_d,
    ).count()
    moods_cnt = db.query(MoodRecord).filter(
        MoodRecord.user_id == current_user.id,
        MoodRecord.recorded_date >= start_d,
        MoodRecord.recorded_date <= end_d,
    ).count()

    title = payload.title or f"Health Summary ({start_d.strftime('%b %d')} – {end_d.strftime('%b %d, %Y')})"
    report = HealthReport(
        user_id=current_user.id,
        title=title,
        date_range_start=start_d,
        date_range_end=end_d,
        summary_snapshot={
            "cycles_count": cycles_cnt,
            "symptoms_count": symptoms_cnt,
            "moods_count": moods_cnt,
        },
        is_demo_data=False,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return {"message": "Health report created.", "id": report.id}


@router.get("/reports/{report_id}/pdf")
def download_health_report_pdf(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(HealthReport).filter(HealthReport.id == report_id, HealthReport.user_id == current_user.id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Health report not found.")

    cycles = (
        db.query(MenstrualCycle)
        .filter(MenstrualCycle.user_id == current_user.id)
        .order_by(MenstrualCycle.start_date.desc())
        .all()
    )
    symptoms = (
        db.query(SymptomRecord)
        .filter(
            SymptomRecord.user_id == current_user.id,
            SymptomRecord.recorded_date >= report.date_range_start,
            SymptomRecord.recorded_date <= report.date_range_end,
        )
        .order_by(SymptomRecord.recorded_date.desc())
        .all()
    )
    moods = (
        db.query(MoodRecord)
        .filter(
            MoodRecord.user_id == current_user.id,
            MoodRecord.recorded_date >= report.date_range_start,
            MoodRecord.recorded_date <= report.date_range_end,
        )
        .order_by(MoodRecord.recorded_date.desc())
        .all()
    )
    sleeps = (
        db.query(SleepTracking)
        .filter(
            SleepTracking.user_id == current_user.id,
            SleepTracking.tracked_date >= report.date_range_start,
            SleepTracking.tracked_date <= report.date_range_end,
        )
        .all()
    )
    acts = (
        db.query(ActivityRecord)
        .filter(
            ActivityRecord.user_id == current_user.id,
            ActivityRecord.tracked_date >= report.date_range_start,
            ActivityRecord.tracked_date <= report.date_range_end,
        )
        .all()
    )
    medicines = db.query(MedicineReminder).filter(MedicineReminder.user_id == current_user.id).all()

    sleep_avg = round(sum(s.duration_hours for s in sleeps) / len(sleeps), 1) if sleeps else 0.0
    act_total = sum(a.duration_minutes for a in acts)
    pcos = current_user.profile.pcos_status if current_user.profile else "none"

    pdf_bytes = build_health_report_pdf(
        user_name=current_user.full_name,
        user_email=current_user.email,
        pcos_status=pcos or "none",
        date_start=report.date_range_start,
        date_end=report.date_range_end,
        cycles=[
            {
                "start_date": c.start_date.isoformat(),
                "end_date": c.end_date.isoformat() if c.end_date else None,
                "period_duration": c.period_duration,
                "cycle_length": c.cycle_length,
                "flow_intensity": c.flow_intensity,
            }
            for c in cycles
        ],
        symptoms=[
            {
                "recorded_date": s.recorded_date.isoformat(),
                "symptom_name": s.symptom_name,
                "severity": s.severity,
                "notes": s.notes,
            }
            for s in symptoms
        ],
        moods=[
            {
                "recorded_date": m.recorded_date.isoformat(),
                "mood": m.mood,
                "intensity": m.intensity,
                "tags": m.tags or [],
            }
            for m in moods
        ],
        sleep_avg=sleep_avg,
        activity_mins_total=act_total,
        medicines=[
            {
                "medicine_name": med.medicine_name,
                "dosage": med.dosage,
                "schedule_time": med.schedule_time,
                "frequency": med.frequency,
            }
            for med in medicines
        ],
    )

    filename = f"Harmonia_Health_Report_{report.id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
