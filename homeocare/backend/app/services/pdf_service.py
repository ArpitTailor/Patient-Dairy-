from io import BytesIO
from datetime import datetime
from xml.sax.saxutils import escape as xml_escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)


def _esc(val, fallback: str = "") -> str:
    """Escape text for safe rendering inside ReportLab XML Paragraph markup."""
    if val is None or val == "":
        return fallback
    return xml_escape(str(val))


def _fmt_date(val) -> str:
    if not val:
        return "—"
    if isinstance(val, datetime):
        return val.strftime("%d %B %Y")
    text = str(val)
    try:
        if len(text) == 10:
            return datetime.strptime(text, "%Y-%m-%d").strftime("%d %B %Y")
        return datetime.fromisoformat(text.replace("Z", "+00:00")).strftime("%d %B %Y")
    except ValueError:
        return text


def generate_prescription_pdf(doctor: dict, patient: dict, prescription: dict, visit: dict = None) -> BytesIO:
    """Generate a printable clinical Homeopathic Prescription PDF in memory."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Prescription - {patient.get('patient_id', '')}",
    )

    styles = getSampleStyleSheet()
    teal = colors.HexColor("#0D9488")
    blue = colors.HexColor("#0284C7")
    dark = colors.HexColor("#0F172A")
    muted = colors.HexColor("#475569")
    light_bg = colors.HexColor("#F0FDFA")
    border_col = colors.HexColor("#CBD5E1")

    title_style = ParagraphStyle(
        "ClinicTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=blue,
        spaceAfter=2,
        fontName="Helvetica-Bold",
    )
    sub_style = ParagraphStyle(
        "ClinicSub",
        parent=styles["Normal"],
        fontSize=9,
        textColor=muted,
        leading=13,
    )
    section_head = ParagraphStyle(
        "SectionHead",
        parent=styles["Heading3"],
        fontSize=10,
        textColor=teal,
        fontName="Helvetica-Bold",
        spaceBefore=8,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=dark,
        leading=13,
    )
    small_muted = ParagraphStyle(
        "SmallMuted",
        parent=styles["Normal"],
        fontSize=8,
        textColor=muted,
        leading=11,
    )

    story = []

    # Header: Clinic & Doctor Details
    clinic_name = _esc(doctor.get("clinic_name"), "HomeoCare Clinic")
    doctor_name = _esc(doctor.get("full_name"), "Doctor")
    qual = _esc(doctor.get("qualification"), "BHMS")
    reg_no = _esc(doctor.get("registration_number"), "N/A")
    spec = _esc(doctor.get("specialization"), "Classical Homeopathy")
    clinic_addr = _esc(doctor.get("clinic_address"))
    clinic_phone = _esc(doctor.get("clinic_phone") or doctor.get("phone"), "—")
    timings = _esc(doctor.get("clinic_timings"))
    doctor_email = _esc(doctor.get("email"))

    left_header = [
        Paragraph(clinic_name, title_style),
        Paragraph(
            f"{clinic_addr}<br/>Phone: {clinic_phone} | {timings}".strip(" |"),
            sub_style,
        ),
    ]
    right_header = [
        Paragraph(f"<b>Dr. {doctor_name}</b>", ParagraphStyle("DocName", parent=body_style, fontSize=11, alignment=2)),
        Paragraph(
            f"{qual} ({spec})<br/>Reg. No: {reg_no}<br/>Email: {doctor_email}",
            ParagraphStyle("DocMeta", parent=sub_style, alignment=2),
        ),
    ]

    header_table = Table(
        [[left_header, right_header]],
        colWidths=[95 * mm, 79 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 4 * mm))
    story.append(HRFlowable(width="100%", thickness=1.5, color=teal))
    story.append(Spacer(1, 4 * mm))

    # Patient Details Box
    rx_date = _fmt_date(prescription.get("prescription_date"))
    visit_date = _fmt_date(visit.get("visit_date")) if visit else rx_date
    age_gender = f"{patient.get('age') if patient.get('age') is not None else '—'} yrs / {patient.get('gender', '—')}"

    patient_rows = [
        [
            Paragraph(f"<b>Patient ID:</b> {_esc(patient.get('patient_id'), '—')}", body_style),
            Paragraph(f"<b>Patient Name:</b> {_esc(patient.get('full_name'), '—')}", body_style),
        ],
        [
            Paragraph(f"<b>Age / Gender:</b> {_esc(age_gender)}", body_style),
            Paragraph(f"<b>Mobile:</b> {_esc(patient.get('mobile_number'), '—')}", body_style),
        ],
        [
            Paragraph(f"<b>Consultation Date:</b> {_esc(visit_date)}", body_style),
            Paragraph(f"<b>Prescription Date:</b> {_esc(rx_date)}", body_style),
        ],
    ]
    patient_table = Table(patient_rows, colWidths=[87 * mm, 87 * mm])
    patient_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), light_bg),
                ("BOX", (0, 0), (-1, -1), 0.75, teal),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(patient_table)
    story.append(Spacer(1, 4 * mm))

    # Complaints
    complaints = prescription.get("complaints_summary") or (
        visit.get("chief_complaint") if visit else ""
    )
    if complaints:
        story.append(Paragraph("Clinical Complaints", section_head))
        story.append(Paragraph(_esc(complaints), body_style))
        story.append(Spacer(1, 2 * mm))

    # Rx Header
    story.append(Paragraph("Rx — Prescribed Homeopathic Medicines", section_head))

    med_rows = [
        [
            Paragraph("<b>#</b>", body_style),
            Paragraph("<b>Medicine &amp; Type</b>", body_style),
            Paragraph("<b>Potency</b>", body_style),
            Paragraph("<b>Dosage</b>", body_style),
            Paragraph("<b>Frequency</b>", body_style),
            Paragraph("<b>Duration</b>", body_style),
            Paragraph("<b>Instructions</b>", body_style),
        ]
    ]

    for idx, med in enumerate(prescription.get("medicines", []), start=1):
        med_name = f"<b>{_esc(med.get('medicine_name', ''))}</b><br/><font size='8' color='#475569'>{_esc(med.get('medicine_type', ''))}</font>"
        med_rows.append(
            [
                Paragraph(str(idx), body_style),
                Paragraph(med_name, body_style),
                Paragraph(_esc(med.get("potency"), "—"), body_style),
                Paragraph(_esc(med.get("dosage"), "—"), body_style),
                Paragraph(_esc(med.get("frequency"), "—"), body_style),
                Paragraph(_esc(med.get("duration"), "—"), body_style),
                Paragraph(_esc(med.get("administration_instructions"), "—"), body_style),
            ]
        )

    med_table = Table(
        med_rows,
        colWidths=[8 * mm, 42 * mm, 18 * mm, 24 * mm, 24 * mm, 22 * mm, 36 * mm],
        repeatRows=1,
    )
    med_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E0F2FE")),
                ("GRID", (0, 0), (-1, -1), 0.5, border_col),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(med_table)
    story.append(Spacer(1, 5 * mm))

    # Doctor Notes & Follow-up
    if prescription.get("doctor_notes"):
        story.append(Paragraph("Doctor Notes &amp; Advice", section_head))
        story.append(Paragraph(_esc(prescription.get("doctor_notes")), body_style))
        story.append(Spacer(1, 3 * mm))

    follow_up = _esc(_fmt_date(prescription.get("follow_up_date")))
    story.append(
        Paragraph(f"<b>Next Follow-up Date:</b> {follow_up}", body_style)
    )
    story.append(Spacer(1, 14 * mm))

    # Signature Area
    sig_table = Table(
        [
            [
                Paragraph(
                    "Confidential clinical record. Generated for authorized medical consultation only.",
                    small_muted,
                ),
                Paragraph(
                    f"_____________________________<br/><b>Dr. {doctor_name}</b><br/>{qual} | Reg: {reg_no}",
                    ParagraphStyle("Sig", parent=body_style, alignment=2),
                ),
            ]
        ],
        colWidths=[104 * mm, 70 * mm],
    )
    sig_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(sig_table)

    doc.build(story)
    buffer.seek(0)
    return buffer

