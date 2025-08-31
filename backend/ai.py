from threading import Thread
from datetime import date
from flask import current_app
from .extensions import db
from .models import Trip, Entry, TripContent, PostReaction
import os
import json
import mimetypes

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
    app = current_app._get_current_object()

    def job():
        try:
            with app.app_context():
                _generate_summary_from_entries(trip_id)
        except Exception as exc:  # best effort stub
            app.logger.exception("AI regeneration failed: %s", exc)

    Thread(target=job, daemon=True).start()


# Optional helpers for future use
def _detect_mime(path: str, default: str) -> str:
    mt, _ = mimetypes.guess_type(path)
    return mt or default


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
            img = {"mime_type": _detect_mime(path, "image/jpeg"), "data": f.read()}
        prompt = "Provide a concise, vivid caption (<=25 words) for this travel photo."
        resp = model.generate_content([prompt, img])
        return getattr(resp, "text", None)
    except Exception as exc:
        current_app.logger.exception("Photo analysis failed: %s", exc)
        return None


def transcribe_audio(path: str) -> str | None:
    """Transcribe an audio file to text (if model supports)."""
    genai = _try_import_gemini()
    api_key = current_app.config.get("GEMINI_API_KEY")
    model_name = current_app.config.get("GEMINI_MODEL", "gemini-2.5-flash-lite")
    if not (genai and api_key):
        return None
    try:
        genai.configure(api_key=api_key)
        model = genai.GenerativeModel(model_name)
        with open(path, "rb") as f:
            audio = {"mime_type": _detect_mime(path, "audio/webm"), "data": f.read()}
        prompt = "Transcribe the following audio. Return just the transcript text."
        resp = model.generate_content([prompt, audio])
        return getattr(resp, "text", None)
    except Exception as exc:
        current_app.logger.exception("Audio transcription failed: %s", exc)
        return None


def caption_photo_for_entry(entry_id: int) -> None:
    e = Entry.query.get(entry_id)
    if not e or e.content_type != "photo" or not e.content:
        return
    caption = analyze_photo(e.content) or "Photo"
    img_url = f"/api/uploads/{e.filename}" if e.filename else None
    thumb_url = None
    try:
        thumbs_subdir = current_app.config.get("THUMBNAILS_SUBDIR", "thumbnails")
        if e.filename:
            # Thumbnails keep same basename with .jpg extension
            base = os.path.splitext(e.filename)[0] + ".jpg"
            thumb_url = f"/api/uploads/{thumbs_subdir}/{base}"
    except Exception:
        thumb_url = None
    if img_url and thumb_url:
        body = f"[![{caption}]({thumb_url})]({img_url})\n\n{caption}"
    elif img_url:
        body = f"![{caption}]({img_url})\n\n{caption}"
    else:
        body = caption
    piece = TripContent(
        trip_id=e.trip_id,
        generated_content=body,
        latitude=e.latitude,
        longitude=e.longitude,
        original_text="Photo caption",
        entry_ids=json.dumps([e.id]),
        content_date=e.timestamp.date(),
    )
    db.session.add(piece)
    db.session.commit()


def transcribe_audio_for_entry(entry_id: int) -> None:
    e = Entry.query.get(entry_id)
    if not e or e.content_type != "audio" or not e.content:
        return
    text = transcribe_audio(e.content) or "Audio recording"
    audio_url = f"/api/uploads/{e.filename}" if e.filename else None
    body = f"[Listen to recording]({audio_url})\n\n{text}" if audio_url else text
    piece = TripContent(
        trip_id=e.trip_id,
        generated_content=body,
        latitude=e.latitude,
        longitude=e.longitude,
        original_text="Audio transcription",
        entry_ids=json.dumps([e.id]),
        content_date=e.timestamp.date(),
    )
    db.session.add(piece)
    db.session.commit()


def rebuild_content_for_trip(trip_id: int, use_ai: bool = True) -> int:
    """Wipe existing content pieces for a trip and rebuild from entries.
    Skips entries marked disabled. Returns number of pieces created.
    """
    trip = Trip.query.get(trip_id)
    if not trip:
        return 0

    # Delete existing pieces and reactions
    PostReaction.query.filter_by(trip_id=trip_id).delete(synchronize_session=False)
    TripContent.query.filter_by(trip_id=trip_id).delete(synchronize_session=False)
    db.session.commit()

    pieces_created = 0
    for e in (
        Entry.query.filter_by(trip_id=trip_id, disabled=False).order_by(Entry.timestamp.asc()).all()
    ):
        body = None
        if e.content_type == "text":
            body = e.content or ""
        elif e.content_type == "photo" and e.content:
            caption = analyze_photo(e.content) if use_ai else None
            caption = caption or "Photo"
            img_url = f"/api/uploads/{e.filename}" if e.filename else None
            thumb_url = None
            try:
                thumbs_subdir = current_app.config.get("THUMBNAILS_SUBDIR", "thumbnails")
                if e.filename:
                    base = os.path.splitext(e.filename)[0] + ".jpg"
                    thumb_url = f"/api/uploads/{thumbs_subdir}/{base}"
            except Exception:
                thumb_url = None
            if img_url and thumb_url:
                body = f"[![{caption}]({thumb_url})]({img_url})\n\n{caption}"
            elif img_url:
                body = f"![{caption}]({img_url})\n\n{caption}"
            else:
                body = caption
        elif e.content_type == "audio" and e.content:
            text = transcribe_audio(e.content) if use_ai else None
            text = text or "Audio recording"
            audio_url = f"/api/uploads/{e.filename}" if e.filename else None
            body = f"[Listen to recording]({audio_url})\n\n{text}" if audio_url else text

        if body is None:
            continue

        piece = TripContent(
            trip_id=trip_id,
            generated_content=body,
            latitude=e.latitude,
            longitude=e.longitude,
            original_text=(e.content if e.content_type == "text" else None),
            entry_ids=json.dumps([e.id]),
            content_date=e.timestamp.date(),
        )
        db.session.add(piece)
        pieces_created += 1

    db.session.commit()
    return pieces_created
