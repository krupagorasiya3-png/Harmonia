from datetime import date, datetime
from io import BytesIO
from typing import Any, Dict, List

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


LAVENDER_DARK = colors.HexColor("#5B4696")
LAVENDER_LIGHT = colors.HexColor("#F3EFFB")
CHARCOAL = colors.HexColor("#26232B")
MUTED = colors.HexColor("#665E72")
BORDER = colors.HexColor("#E6E0EE")


def build_health_report_pdf(
    user_name: str,
    user_email: str,
    pcos_status: str,
    date_start: date,
    date_end: date,
    cycles: List[Dict[str, Any]],
    symptoms: List[Dict[str, Any]],
    moods: List[Dict[str, Any]],
    sleep_avg: float,
    activity_mins_total: int,
    medicines: List[Dict[str, Any]],
) -> bytes:
    """
    Generates a clean, clinically legible PDF report containing ONLY user-recorded data.
    Clearly notes that Harmonia does not provide medical diagnoses.
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title="Harmonia Personal Health Summary",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "HarmoniaTitle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=LAVENDER_DARK,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "HarmoniaSub",
        parent=styles["Normal"],
        fontSize=10,
        textColor=MUTED,
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "HarmoniaSection",
        parent=styles["Heading2"],
        fontSize=13,
        textColor=CHARCOAL,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "HarmoniaBody",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=CHARCOAL,
        leading=13,
    )
    disclaimer_style = ParagraphStyle(
        "HarmoniaDisclaimer",
        parent=styles["Normal"],
        fontSize=8.5,
        textColor=MUTED,
        leading=12,
    )

    story = []

    story.append(Paragraph("HARMONIA — Personal Health & Wellness Report", title_style))
    story.append(
        Paragraph(
            f"Prepared for <b>{user_name}</b> ({user_email}) &bull; "
            f"Reporting Window: {date_start.strftime('%b %d, %Y')} to {date_end.strftime('%b %d, %Y')} &bull; "
            f"Generated {datetime.now().strftime('%b %d, %Y %H:%M')}",
            subtitle_style,
        )
    )

    # Notice box
    notice_table = Table(
        [[Paragraph(
            "<b>Clinical Transparency Notice:</b> All information below is self-recorded by the user inside Harmonia. "
            "Harmonia does not generate medical diagnoses, hormonal measurements, or prescriptions. "
            "Please interpret this history alongside a qualified healthcare professional.",
            disclaimer_style,
        )]],
        colWidths=[174 * mm],
    )
    notice_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LAVENDER_LIGHT),
        ("BOX", (0, 0), (-1, -1), 0.75, BORDER),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(notice_table)
    story.append(Spacer(1, 8))

    # Summary Profile
    story.append(Paragraph("1. Profile & Lifestyle Summary", section_style))
    summary_data = [
        ["Self-Reported PCOD/PCOS Status", (pcos_status or "Not specified").replace("_", " ").title()],
        ["Average Recorded Sleep Duration", f"{sleep_avg} hrs / night" if sleep_avg else "No sleep logs in period"],
        ["Total Recorded Physical Activity", f"{activity_mins_total} minutes in reporting window"],
        ["Cycles Logged in History", str(len(cycles))],
    ]
    t_sum = Table(summary_data, colWidths=[72 * mm, 102 * mm])
    t_sum.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("TEXTCOLOR", (0, 0), (-1, -1), CHARCOAL),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("BACKGROUND", (0, 0), (0, -1), LAVENDER_LIGHT),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t_sum)

    # Menstrual History
    story.append(Paragraph("2. Recorded Menstrual Cycle History", section_style))
    if cycles:
        c_rows = [["Start Date", "End Date", "Period Duration", "Cycle Length", "Flow"]]
        for c in cycles[:10]:
            c_rows.append([
                str(c.get("start_date", "-")),
                str(c.get("end_date") or "Ongoing / Unrecorded"),
                f"{c['period_duration']} days" if c.get("period_duration") else "-",
                f"{c['cycle_length']} days" if c.get("cycle_length") else "-",
                str(c.get("flow_intensity") or "-").title(),
            ])
        t_cyc = Table(c_rows, colWidths=[34 * mm, 42 * mm, 34 * mm, 32 * mm, 32 * mm])
        t_cyc.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), LAVENDER_DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t_cyc)
    else:
        story.append(Paragraph("No menstrual cycle records logged in this window.", body_style))

    # Symptoms
    story.append(Paragraph("3. Recorded Symptoms", section_style))
    if symptoms:
        s_rows = [["Date", "Symptom", "Severity (1-5)", "Notes"]]
        for s in symptoms[:15]:
            s_rows.append([
                str(s.get("recorded_date", "-")),
                str(s.get("symptom_name", "-")),
                str(s.get("severity", "-")),
                str(s.get("notes") or "-")[:60],
            ])
        t_sym = Table(s_rows, colWidths=[28 * mm, 48 * mm, 28 * mm, 70 * mm])
        t_sym.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), LAVENDER_DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t_sym)
    else:
        story.append(Paragraph("No symptoms recorded in this window.", body_style))

    # Mood Summary
    story.append(Paragraph("4. Recorded Mood Check-ins", section_style))
    if moods:
        m_rows = [["Date", "Mood", "Intensity (1-5)", "Tags"]]
        for m in moods[:12]:
            tags = ", ".join(m.get("tags") or []) or "-"
            m_rows.append([
                str(m.get("recorded_date", "-")),
                str(m.get("mood", "-")).title(),
                str(m.get("intensity", "-")),
                tags[:50],
            ])
        t_mood = Table(m_rows, colWidths=[30 * mm, 42 * mm, 32 * mm, 70 * mm])
        t_mood.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), LAVENDER_DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t_mood)
    else:
        story.append(Paragraph("No mood records logged in this window.", body_style))

    # Medication records
    story.append(Paragraph("5. User-Recorded Medication & Supplement Schedule", section_style))
    if medicines:
        med_rows = [["Name", "Dosage (User-Entered)", "Schedule", "Frequency"]]
        for med in medicines:
            med_rows.append([
                str(med.get("medicine_name", "-")),
                str(med.get("dosage", "-")),
                str(med.get("schedule_time", "-")),
                str(med.get("frequency", "-")),
            ])
        t_med = Table(med_rows, colWidths=[54 * mm, 48 * mm, 36 * mm, 36 * mm])
        t_med.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), LAVENDER_DARK),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t_med)
    else:
        story.append(Paragraph("No medication records saved.", body_style))

    doc.build(story)
    return buffer.getvalue()
