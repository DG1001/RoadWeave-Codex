from threading import Thread
from datetime import date, datetime
from flask import current_app
from .extensions import db
from .models import Trip, Entry, TripContent


def _generate_summary_from_entries(trip_id: int) -> int:
    trip = Trip.query.get(trip_id)
    if not trip:
        return 0
    entries = (
        Entry.query.filter_by(trip_id=trip_id, disabled=False)
        .order_by(Entry.timestamp.asc())
        .all()
    )
    if not entries:
        return 0
    lines = []
    for e in entries[:50]:  # cap to keep stub small
        when = e.timestamp.strftime("%Y-%m-%d %H:%M")
        who = e.traveler.name if e.traveler else "Someone"
        if e.content_type == "text":
            snippet = (e.content or "").strip()
            snippet = snippet[:200] + ("…" if len(snippet) > 200 else "")
            lines.append(f"- {when} • {who}: {snippet}")
        else:
            kind = "photo" if e.content_type == "photo" else "audio"
            lines.append(f"- {when} • {who} uploaded a {kind}.")
    md = [
        f"# {trip.name}",
        "",
        "A brief auto-generated recap based on recent entries:",
        "",
        *lines,
    ]
    piece = TripContent(
        trip_id=trip_id,
        generated_content="\n".join(md),
        content_date=date.today(),
    )
    db.session.add(piece)
    db.session.commit()
    return 1


def start_regeneration(trip_id: int) -> None:
    def job():
        try:
            with current_app.app_context():
                _generate_summary_from_entries(trip_id)
        except Exception as exc:  # best effort stub
            current_app.logger.exception("AI regeneration failed: %s", exc)

    Thread(target=job, daemon=True).start()

