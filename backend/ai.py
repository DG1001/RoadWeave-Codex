from threading import Thread
from datetime import date
from flask import current_app
from .extensions import db
from .models import Trip, Entry, TripContent

def _try_import_gemini():
    try:
        import google.generativeai as genai  # type: ignore
        return genai
    except Exception:
        return None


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

    # Attempt Gemini generation if configured; fallback to local summary
    genai = _try_import_gemini()
    api_key = current_app.config.get("GEMINI_API_KEY")
    model_name = current_app.config.get("GEMINI_MODEL", "gemini-1.5-flash")

    if genai and api_key:
        try:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel(model_name)

            # Build a compact prompt from entries
            bullets = []
            for e in entries[:100]:
                when = e.timestamp.strftime("%Y-%m-%d %H:%M")
                who = e.traveler.name if e.traveler else "Someone"
                if e.content_type == "text":
                    snippet = (e.content or "").replace("\n", " ")
                    snippet = snippet[:500]
                    bullets.append(f"- {when} • {who}: {snippet}")
                else:
                    kind = "photo" if e.content_type == "photo" else "audio"
                    loc = f" @({e.latitude:.4f},{e.longitude:.4f})" if (e.latitude and e.longitude) else ""
                    bullets.append(f"- {when} • {who} uploaded {kind}{loc}.")

            lang = trip.blog_language or "en"
            system_prompt = (
                "You are an expert travel blogger. Draft a cohesive, engaging markdown blog post "
                "summarizing the following bullet-point trip diary. Use the given language code. "
                "Prefer clear section headings, short paragraphs, and keep it under 700 words."
            )
            user_prompt = (
                f"Language: {lang}\nTrip: {trip.name}\n\nEntries as bullets:\n" + "\n".join(bullets)
            )
            resp = model.generate_content([system_prompt, user_prompt])
            text = getattr(resp, "text", None) or (getattr(resp, "candidates", None) and str(resp.candidates[0].content.parts[0].text))
            if text:
                piece = TripContent(trip_id=trip_id, generated_content=text, content_date=date.today())
                db.session.add(piece)
                db.session.commit()
                return 1
        except Exception as exc:
            current_app.logger.exception("Gemini generation failed: %s", exc)

    # Fallback local summary
    lines = []
    for e in entries[:50]:
        when = e.timestamp.strftime("%Y-%m-%d %H:%M")
        who = e.traveler.name if e.traveler else "Someone"
        if e.content_type == "text":
            snippet = (e.content or "").strip()
            snippet = snippet[:200] + ("…" if len(snippet) > 200 else "")
            lines.append(f"- {when} • {who}: {snippet}")
        else:
            kind = "photo" if e.content_type == "photo" else "audio"
            lines.append(f"- {when} • {who} uploaded a {kind}.")
    md = [f"# {trip.name}", "", "Auto-generated recap:", "", *lines]
    piece = TripContent(trip_id=trip_id, generated_content="\n".join(md), content_date=date.today())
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


# Optional helpers for future use
def analyze_photo(path: str) -> str | None:
    """Analyze a photo and return a short caption (via Gemini if configured)."""
    genai = _try_import_gemini()
    api_key = current_app.config.get("GEMINI_API_KEY")
    model_name = current_app.config.get("GEMINI_MODEL", "gemini-1.5-flash")
    if not (genai and api_key):
        return None
    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel(model_name)
        with open(path, "rb") as f:
            img = {"mime_type": "image/jpeg", "data": f.read()}
        prompt = "Provide a concise, vivid caption (<=25 words) for this travel photo."
        resp = model.generate_content([prompt, img])
        return getattr(resp, "text", None)
    except Exception as exc:
        current_app.logger.exception("Photo analysis failed: %s", exc)
        return None


def transcribe_audio(path: str) -> str | None:
    """Transcribe an audio file to text caption (if model supports)."""
    # Many Gemini models do not do direct speech-to-text via SDK; keep as placeholder.
    return None
