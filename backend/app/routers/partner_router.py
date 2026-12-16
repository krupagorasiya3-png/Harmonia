import secrets
from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import (
    DoctorAppointment,
    MenstrualCycle,
    MoodRecord,
    PartnerConnection,
    PartnerSharingPermission,
    SymptomRecord,
    User,
)
from ..schemas import PartnerConnectCodeRequest, PartnerPermissionsUpdateRequest
from ..services.cycle_engine import estimate_cycle_state

router = APIRouter(prefix="/api/partner", tags=["Partner Connect"])

PARTNER_EDUCATIONAL_RESOURCES = [
    {
        "title": "Understanding PCOD/PCOS Without Pressure",
        "summary": "PCOD/PCOS affects energy, mood, and cycle timing differently for every woman. Consistent listening without unsolicited advice helps most.",
    },
    {
        "title": "How Cycle Phases Can Influence Energy",
        "summary": "Energy often dips during menstruation and the late luteal phase. Offering practical help with errands or meals is deeply supportive.",
    },
    {
        "title": "Supporting Emotional Fluctuations",
        "summary": "Validate her feelings first ('I'm here with you') rather than rushing to fix symptoms.",
    },
]

PARTNER_SUPPORT_SUGGESTIONS = [
    "Ask gently: 'Would you like quiet company, a warm drink, or help with chores today?'",
    "Keep shared plans flexible during days she flags lower energy or discomfort.",
    "Respect her privacy settings — what she chooses to keep private is hers alone.",
]


def _serialize_permissions(perm: PartnerSharingPermission):
    return {
        "share_estimated_period_dates": perm.share_estimated_period_dates,
        "share_period_status": perm.share_period_status,
        "share_mood_updates": perm.share_mood_updates,
        "share_selected_symptoms": perm.share_selected_symptoms,
        "share_educational_resources": perm.share_educational_resources,
    }


def _build_shared_partner_payload(owner: User, perm: PartnerSharingPermission, db: Session):
    """
    Strictly builds ONLY what the woman explicitly enabled.
    Private journals and AI conversations are NEVER accessed or returned.
    """
    shared = {
        "owner_name": owner.full_name.split()[0],
        "permissions": _serialize_permissions(perm),
        "estimated_period_dates": None,
        "period_status": None,
        "shared_mood": None,
        "shared_symptoms": None,
        "educational_resources": None,
        "support_suggestions": PARTNER_SUPPORT_SUGGESTIONS,
        "shared_reminders": [],
    }

    cycles = db.query(MenstrualCycle).filter(MenstrualCycle.user_id == owner.id).all()
    cycle_state = estimate_cycle_state(cycles, owner.profile)

    if perm.share_estimated_period_dates and cycle_state.get("has_cycle_data"):
        shared["estimated_period_dates"] = {
            "estimated_window_start": cycle_state.get("estimated_window_start"),
            "estimated_window_end": cycle_state.get("estimated_window_end"),
            "days_until_estimated_period": cycle_state.get("days_until_estimated_period"),
            "note": "Statistical estimate only — not a confirmed date.",
        }
        if cycle_state.get("days_until_estimated_period") is not None and 0 <= cycle_state["days_until_estimated_period"] <= 5:
            shared["shared_reminders"].append(
                f"Estimated period window approaches in ~{cycle_state['days_until_estimated_period']} days — extra comfort & patience appreciated."
            )

    if perm.share_period_status and cycle_state.get("has_cycle_data"):
        shared["period_status"] = {
            "is_currently_on_period": cycle_state.get("is_currently_on_period"),
            "current_phase": cycle_state.get("current_phase"),
        }

    if perm.share_mood_updates:
        latest_mood = (
            db.query(MoodRecord)
            .filter(MoodRecord.user_id == owner.id)
            .order_by(MoodRecord.recorded_date.desc(), MoodRecord.recorded_at.desc())
            .first()
        )
        if latest_mood:
            shared["shared_mood"] = {
                "mood": latest_mood.mood,
                "intensity": latest_mood.intensity,
                "recorded_date": latest_mood.recorded_date.isoformat(),
            }

    if perm.share_selected_symptoms:
        recent_syms = (
            db.query(SymptomRecord)
            .filter(SymptomRecord.user_id == owner.id, SymptomRecord.recorded_date >= date.today() - timedelta(days=7))
            .order_by(SymptomRecord.recorded_date.desc())
            .limit(5)
            .all()
        )
        shared["shared_symptoms"] = [
            {
                "symptom_name": s.symptom_name,
                "severity": s.severity,
                "recorded_date": s.recorded_date.isoformat(),
            }
            for s in recent_syms
        ]

    if perm.share_educational_resources:
        shared["educational_resources"] = PARTNER_EDUCATIONAL_RESOURCES

    # Upcoming appointments only if period dates or status shared (as gentle shared reminder)
    if perm.share_estimated_period_dates or perm.share_period_status:
        appts = (
            db.query(DoctorAppointment)
            .filter(
                DoctorAppointment.user_id == owner.id,
                DoctorAppointment.appointment_date >= date.today(),
                DoctorAppointment.status == "upcoming",
            )
            .order_by(DoctorAppointment.appointment_date.asc())
            .limit(2)
            .all()
        )
        for a in appts:
            shared["shared_reminders"].append(
                f"Shared calendar reminder: {a.specialty or 'Wellness'} visit on {a.appointment_date.strftime('%b %d')}."
            )

    return shared


@router.get("")
def get_partner_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Check if user owns a connection
    conn = (
        db.query(PartnerConnection)
        .filter(PartnerConnection.owner_user_id == current_user.id, PartnerConnection.status != "revoked")
        .order_by(PartnerConnection.created_at.desc())
        .first()
    )
    # Check if user is connected AS a partner
    as_partner_conn = (
        db.query(PartnerConnection)
        .filter(PartnerConnection.partner_user_id == current_user.id, PartnerConnection.status == "connected")
        .order_by(PartnerConnection.updated_at.desc(), PartnerConnection.id.desc())
        .first()
    )

    owner_view = None
    if conn:
        perm = conn.permissions
        if not perm:
            perm = PartnerSharingPermission(connection_id=conn.id, owner_user_id=current_user.id)
            db.add(perm)
            db.commit()
            db.refresh(perm)
        owner_view = {
            "connection_id": conn.id,
            "invitation_code": conn.invitation_code,
            "status": conn.status,
            "partner_name": conn.partner_name,
            "partner_email": conn.partner_email,
            "permissions": _serialize_permissions(perm),
            "partner_preview": _build_shared_partner_payload(current_user, perm, db) if conn.status == "connected" else None,
        }

    partner_dashboard = None
    if as_partner_conn:
        owner = db.query(User).filter(User.id == as_partner_conn.owner_user_id).first()
        if owner and as_partner_conn.permissions:
            partner_dashboard = _build_shared_partner_payload(owner, as_partner_conn.permissions, db)

    return {
        "user_role": current_user.role,
        "owner_connection": owner_view,
        "partner_dashboard": partner_dashboard,
    }


@router.post("/invite")
def generate_invitation(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Revoke previous pending invites
    db.query(PartnerConnection).filter(
        PartnerConnection.owner_user_id == current_user.id,
        PartnerConnection.status == "pending",
    ).update({"status": "revoked"})

    code = f"HARM-{secrets.token_hex(3).upper()}"
    conn = PartnerConnection(
        owner_user_id=current_user.id,
        invitation_code=code,
        status="pending",
    )
    db.add(conn)
    db.flush()
    perm = PartnerSharingPermission(
        connection_id=conn.id,
        owner_user_id=current_user.id,
        share_estimated_period_dates=False,
        share_period_status=False,
        share_mood_updates=False,
        share_selected_symptoms=False,
        share_educational_resources=False,
    )
    db.add(perm)
    db.commit()
    return {"invitation_code": code, "status": "pending", "connection_id": conn.id}


@router.post("/connect")
def connect_with_invitation(
    payload: PartnerConnectCodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    code = payload.invitation_code.strip().upper()
    conn = db.query(PartnerConnection).filter(PartnerConnection.invitation_code == code).first()
    if not conn or conn.status == "revoked":
        raise HTTPException(status_code=404, detail="Invitation code not found or no longer active.")

    if conn.owner_user_id == current_user.id:
        # Owner is manually linking a partner by invitation details for demo/testing
        conn.partner_name = payload.partner_name or "Connected Partner"
        conn.partner_email = payload.partner_email
        conn.status = "pending"
    else:
        conn.partner_user_id = current_user.id
        conn.partner_name = payload.partner_name or current_user.full_name
        conn.partner_email = payload.partner_email or current_user.email
        conn.status = "pending"

    db.commit()
    return {"message": "Connection request submitted. Waiting for approval.", "status": conn.status}


@router.post("/respond/{action}")
def respond_to_connection(
    action: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if action not in ("accept", "reject", "revoke"):
        raise HTTPException(status_code=400, detail="Invalid action.")

    conn = (
        db.query(PartnerConnection)
        .filter(PartnerConnection.owner_user_id == current_user.id, PartnerConnection.status != "revoked")
        .order_by(PartnerConnection.created_at.desc())
        .first()
    )
    if not conn:
        raise HTTPException(status_code=404, detail="No active partner connection found.")

    if action == "accept":
        conn.status = "connected"
    elif action == "reject":
        conn.status = "rejected"
    else:
        conn.status = "revoked"
        if conn.permissions:
            conn.permissions.share_estimated_period_dates = False
            conn.permissions.share_period_status = False
            conn.permissions.share_mood_updates = False
            conn.permissions.share_selected_symptoms = False
            conn.permissions.share_educational_resources = False

    db.commit()
    return {"message": f"Partner connection {conn.status}.", "status": conn.status}


@router.put("/permissions")
def update_permissions(
    payload: PartnerPermissionsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conn = (
        db.query(PartnerConnection)
        .filter(PartnerConnection.owner_user_id == current_user.id, PartnerConnection.status != "revoked")
        .order_by(PartnerConnection.created_at.desc())
        .first()
    )
    if not conn or not conn.permissions:
        raise HTTPException(status_code=404, detail="No partner connection found.")

    perm = conn.permissions
    for field in (
        "share_estimated_period_dates",
        "share_period_status",
        "share_mood_updates",
        "share_selected_symptoms",
        "share_educational_resources",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(perm, field, val)

    db.commit()
    return {"message": "Partner sharing permissions updated.", "permissions": _serialize_permissions(perm)}
