import io
from datetime import datetime, timezone
from typing import Any, Optional
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle


def generate_pdf_report(
    validation_summary: Optional[dict[str, Any]] = None,
    evaluation: Optional[dict[str, Any]] = None,
) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter, leftMargin=48, rightMargin=48, topMargin=48, bottomMargin=48)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BioScopeTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#15242C"),
        spaceAfter=6,
    )
    h2_style = ParagraphStyle(
        "BioScopeH2",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#086B68"),
        spaceBefore=12,
        spaceAfter=4,
    )
    body = styles["BodyText"]
    body.fontSize = 9.5
    body.leading = 13

    vs = validation_summary or {}
    ev = evaluation or {"label": "Not Evaluated", "evaluated": False}
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    story = [
        Paragraph("BioScope — Nipah Virus Research &amp; Evaluation Report", title_style),
        Paragraph(f"Generated: {now} · Case Study: Nipah Virus (NiV)", body),
        Spacer(1, 10),
        Paragraph("1. Project Introduction &amp; Public Health Overview", h2_style),
        Paragraph(
            "BioScope presents verified WHO public health facts, historical outbreak aggregate markers, "
            "synthetic demonstration data validation, and interactive 3D/VR anatomical education. "
            "Nipah virus (NiV) was first identified in 1998 in Malaysia, with fruit bats (Pteropus genus) "
            "as natural reservoir, typical incubation 4–14 days, and WHO-estimated CFR of 40%–75%. "
            "No licensed specific antiviral drug or vaccine is currently available; management is supportive care.",
            body,
        ),
        Paragraph("2. Data Validation Summary", h2_style),
    ]

    val_table = Table(
        [
            ["Metric", "Value"],
            ["Total Files", str(vs.get("totalFiles", 0))],
            ["Total Demo Records", str(vs.get("totalDemoRecords", 0))],
            ["Valid Records", str(vs.get("validRecords", 0))],
            ["Missing Values", str(vs.get("missingValues", 0))],
            ["Duplicate Records", str(vs.get("duplicateRecords", 0))],
            ["Invalid Rows", str(vs.get("invalidRows", 0))],
            ["Completeness", f"{vs.get('completenessPercent', 0)}%"],
            ["Validation Status", str(vs.get("status", "empty")).upper()],
        ],
        colWidths=[220, 260],
    )
    val_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EDF3F3")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#15242C")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DFE5E7")),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(val_table)

    story.append(Paragraph("3. Evaluation Status &amp; Metrics", h2_style))
    story.append(Paragraph(f"Status: <b>{ev.get('label', 'Not Evaluated')}</b>", body))
    if ev.get("evaluated"):
        story.append(
            Paragraph(
                f"AUROC: {ev.get('auroc')} | Recall: {ev.get('recall')} | "
                f"Precision: {ev.get('precision')} | F1: {ev.get('f1')} | "
                f"Random Baseline: {ev.get('randomBaseline', 0.5)}",
                body,
            )
        )
        story.append(Paragraph(str(ev.get("disclaimer", "")), body))
    else:
        story.append(
            Paragraph(
                "No valid evaluation has been executed. BioScope never fabricates pathogen prediction metrics.",
                body,
            )
        )

    story.append(Paragraph("4. Limitations &amp; Safety Scope", h2_style))
    story.append(
        Paragraph(
            "This platform does NOT implement Nipah mutation risk prediction, immune escape scoring, "
            "host-entry optimization, receptor affinity prediction, organ targeting, or infectious progression "
            "calculations. Educational 3D visualizations illustrate concepts across scales without asserting "
            "causal mutation-to-organ outcomes.",
            body,
        )
    )

    story.append(Paragraph("5. Primary References", h2_style))
    story.append(
        Paragraph(
            "WHO Nipah Virus Fact Sheet: https://www.who.int/news-room/fact-sheets/detail/nipah-virus<br/>"
            "WHO Disease Outbreak News: https://www.who.int/emergencies/disease-outbreak-news<br/>"
            "MoHFW India: https://www.mohfw.gov.in/<br/>"
            "NIH 3D / Human Reference Atlas: https://3d.nih.gov/<br/>"
            "Z-Anatomy / BodyParts3D: https://github.com/Z-Anatomy/Models-of-human-anatomy",
            body,
        )
    )

    doc.build(story)
    return buf.getvalue()
