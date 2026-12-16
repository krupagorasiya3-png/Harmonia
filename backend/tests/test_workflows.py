import os
import sys
from datetime import date, timedelta
import httpx


BASE_URL = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:8011")


def run_all_workflows():
    with httpx.Client(base_url=BASE_URL, timeout=15.0) as client:
        # 0. Health check
        r = client.get("/api/health")
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "ok"
        print("[OK] Health check", flush=True)

        # Workflow 1: Register -> Login -> Onboarding -> Dashboard
        unique_email = f"riya.{int(date.today().strftime('%Y%m%d'))}@harmonia.health"
        reg_res = client.post("/api/auth/register", json={
            "full_name": "Riya Patel",
            "email": unique_email,
            "password": "SafePassword123!",
            "confirm_password": "SafePassword123!",
        })
        if reg_res.status_code == 400:
            login_res = client.post("/api/auth/login", json={
                "email": unique_email,
                "password": "SafePassword123!",
            })
            assert login_res.status_code == 200, login_res.text
            token = login_res.json()["access_token"]
        else:
            assert reg_res.status_code == 201, reg_res.text
            token = reg_res.json()["access_token"]

        headers = {"Authorization": f"Bearer {token}"}

        onb = client.post("/api/auth/onboarding", headers=headers, json={
            "age": 25,
            "preferred_language": "en",
            "dietary_preference": "vegetarian",
            "wellness_goals": ["Track cycle patterns"],
            "avg_cycle_length": 29,
            "typical_period_duration": 5,
            "pcos_status": "self_reported",
        })
        assert onb.status_code == 200, onb.text
        assert onb.json()["onboarding_completed"] is True

        dash = client.get("/api/dashboard", headers=headers)
        assert dash.status_code == 200, dash.text
        print("[OK] Workflow 1: Register -> Login -> Onboarding -> Dashboard", flush=True)

        # Workflow 2: Menstrual start -> end -> calendar
        p_start = (date.today() - timedelta(days=3)).isoformat()
        p_end = date.today().isoformat()
        rs = client.post("/api/cycles/period-start", headers=headers, json={
            "start_date": p_start,
            "flow_intensity": "moderate",
        })
        assert rs.status_code == 200, rs.text

        re_ = client.post("/api/cycles/period-end", headers=headers, json={
            "end_date": p_end,
        })
        assert re_.status_code == 200, re_.text

        cal = client.get(
            f"/api/cycles/calendar?year={date.today().year}&month={date.today().month}",
            headers=headers,
        )
        assert cal.status_code == 200, cal.text
        assert cal.json()["summary"]["has_cycle_data"] is True
        print("[OK] Workflow 2: Menstrual start -> end -> calendar", flush=True)

        # Workflow 3: Mood -> Journal -> History
        m_res = client.post("/api/mood", headers=headers, json={
            "mood": "calm",
            "intensity": 4,
            "tags": ["Self-care"],
            "journal_title": "Evening breath",
            "journal_content": "Feeling peaceful and supported after a quiet walk.",
        })
        assert m_res.status_code == 200, m_res.text
        m_list = client.get("/api/mood", headers=headers)
        assert m_list.status_code == 200
        assert len(m_list.json()["moods"]) >= 1
        assert len(m_list.json()["journals"]) >= 1
        print("[OK] Workflow 3: Mood -> Journal -> History", flush=True)

        # Workflow 4: Water -> Wellness -> Weekly chart
        w_res = client.post("/api/wellness/water", headers=headers, json={"amount_ml": 500})
        assert w_res.status_code == 200
        well = client.get("/api/wellness", headers=headers)
        assert well.status_code == 200
        assert well.json()["hydration"]["today_ml"] >= 500
        assert len(well.json()["hydration"]["weekly"]) == 7
        print("[OK] Workflow 4: Water -> Hydration progress -> Weekly chart", flush=True)

        # Workflow 5: AI Companion -> Multilingual switch
        ai_en = client.post("/api/ai/chat", headers=headers, json={
            "content": "Help me understand PCOS.",
            "language": "en",
        })
        assert ai_en.status_code == 200, ai_en.text
        sess_id = ai_en.json()["session_id"]

        ai_guj = client.post("/api/ai/chat", headers=headers, json={
            "session_id": sess_id,
            "content": "Aaje mane bahu mood swings thai rahya chhe.",
            "language": "gujlish",
        })
        assert ai_guj.status_code == 200, ai_guj.text
        assert "tame" in ai_guj.json()["assistant_message"]["content"].lower()
        print("[OK] Workflow 5: AI Companion -> Contextual reply -> Multilingual switch", flush=True)

        # Workflow 6: Meal plan -> Mark meal completed
        gen_plan = client.post("/api/nutrition/generate", headers=headers, json={"dietary_preference": "vegetarian"})
        assert gen_plan.status_code == 200, gen_plan.text
        nut = client.get("/api/nutrition", headers=headers)
        assert nut.status_code == 200
        meal_id = nut.json()["today_meals"][0]["id"]
        tog = client.post(f"/api/nutrition/meals/{meal_id}/toggle-complete", headers=headers)
        assert tog.status_code == 200
        assert tog.json()["is_completed"] is True
        print("[OK] Workflow 6: Nutrition plan -> Mark meal completed", flush=True)

        # Workflow 7: Medicine -> Reminder -> Taken
        med = client.post("/api/records/medicines", headers=headers, json={
            "medicine_name": "Vitamin D3",
            "dosage": "1000 IU",
            "schedule_time": "09:00 AM",
        })
        assert med.status_code == 200
        med_id = med.json()["id"]
        med_tog = client.post(f"/api/records/medicines/{med_id}/toggle-taken", headers=headers)
        assert med_tog.status_code == 200
        assert med_tog.json()["taken_today"] is True
        print("[OK] Workflow 7: Medicine reminder -> Mark taken", flush=True)

        # Workflow 8: Generate Health Report -> Download PDF
        rep = client.post("/api/records/reports", headers=headers, json={"title": "Test Clinical Summary"})
        assert rep.status_code == 200
        rep_id = rep.json()["id"]
        pdf_res = client.get(f"/api/records/reports/{rep_id}/pdf", headers=headers)
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content.startswith(b"%PDF-")
        print("[OK] Workflow 8: Health Report -> PDF download verified", flush=True)

        # Workflow 9: Partner Connect -> Default permissions OFF -> Partner Dashboard
        inv = client.post("/api/partner/invite", headers=headers)
        assert inv.status_code == 200
        code = inv.json()["invitation_code"]

        p_login = client.post("/api/auth/demo-login?role=partner")
        assert p_login.status_code == 200
        p_headers = {"Authorization": f"Bearer {p_login.json()['access_token']}"}

        conn_req = client.post("/api/partner/connect", headers=p_headers, json={"invitation_code": code})
        assert conn_req.status_code == 200

        acc = client.post("/api/partner/respond/accept", headers=headers)
        assert acc.status_code == 200

        ov = client.get("/api/partner", headers=headers)
        perms = ov.json()["owner_connection"]["permissions"]
        assert all(v is False for v in perms.values()), perms

        upd = client.put("/api/partner/permissions", headers=headers, json={
            "share_mood_updates": True,
            "share_educational_resources": True,
        })
        assert upd.status_code == 200

        p_dash = client.get("/api/partner", headers=p_headers)
        pd = p_dash.json()["partner_dashboard"]
        assert pd["shared_mood"] is not None
        assert pd["educational_resources"] is not None
        assert pd["estimated_period_dates"] is None
        assert pd["shared_symptoms"] is None
        assert "journals" not in pd
        print("[OK] Workflow 9: Partner Connect -> Strict permission filtering verified", flush=True)

        # Demo user verification + Insights + Search
        demo_login = client.post("/api/auth/demo-login?role=user")
        assert demo_login.status_code == 200
        d_headers = {"Authorization": f"Bearer {demo_login.json()['access_token']}"}
        d_dash = client.get("/api/dashboard", headers=d_headers)
        assert d_dash.status_code == 200
        assert len(d_dash.json()["personalized_insights"]) >= 1

        ins = client.get("/api/insights", headers=d_headers)
        assert ins.status_code == 200
        assert len(ins.json()["heatmap"]) == 28

        srch = client.get("/api/search?q=poha", headers=d_headers)
        assert srch.status_code == 200
        assert len(srch.json()["results"]) >= 1
        print("[OK] Demo account, Insights, Heatmap & Global Search verified", flush=True)


if __name__ == "__main__":
    import traceback
    try:
        run_all_workflows()
    except Exception as exc:
        traceback.print_exc()
        sys.exit(1)
