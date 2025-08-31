import os
from flask import Blueprint, request, current_app
from werkzeug.utils import secure_filename
from ..extensions import db
from ..models import Traveler, Entry, TripContent
from .. import tasks
from ..ai import caption_photo_for_entry, transcribe_audio_for_entry
from ..images import process_image


traveler_bp = Blueprint("traveler", __name__)


@traveler_bp.get("/verify/<token>")
def verify_traveler(token: str):
    traveler = Traveler.query.filter_by(token=token).first()
    if not traveler:
        return {"error": "Invalid token"}, 404
    return {
        "traveler": {
            "id": traveler.id,
            "name": traveler.name,
            "trip": {"id": traveler.trip.id, "name": traveler.trip.name},
        }
    }


@traveler_bp.post("/<token>/entries")
def create_entry(token: str):
    traveler = Traveler.query.filter_by(token=token).first()
    if not traveler:
        return {"error": "Invalid token"}, 404

    content_type = request.form.get("content_type") or (request.json or {}).get("content_type")
    if content_type not in {"text", "photo", "audio"}:
        return {"error": "content_type must be text, photo, or audio"}, 400

    latitude = request.form.get("latitude") or (request.json or {}).get("latitude")
    longitude = request.form.get("longitude") or (request.json or {}).get("longitude")
    lat = float(latitude) if latitude is not None else None
    lng = float(longitude) if longitude is not None else None

    content = None
    filename = None
    if content_type == "text":
        content = request.form.get("content") or (request.json or {}).get("content")
        if not content:
            return {"error": "content is required for text entries"}, 400
    else:
        f = request.files.get("file")
        if not f:
            return {"error": "file is required for photo/audio entries"}, 400
        os.makedirs(current_app.config["UPLOAD_FOLDER"], exist_ok=True)
        filename = secure_filename(f.filename)
        path = os.path.join(current_app.config["UPLOAD_FOLDER"], filename)
        f.save(path)
        # Post-process images to reduce size and generate thumbnail
        if content_type == "photo":
            processed_path = process_image(path)
            content = processed_path
            # Update filename if extension changed
            if os.path.basename(processed_path) != filename:
                filename = os.path.basename(processed_path)
            # Generate thumbnail
            thumbs_dir = os.path.join(current_app.config["UPLOAD_FOLDER"], current_app.config["THUMBNAILS_SUBDIR"])
            from ..images import generate_thumbnail
            generate_thumbnail(processed_path, thumbs_dir)
        else:
            content = path

    entry = Entry(
        trip_id=traveler.trip_id,
        traveler_id=traveler.id,
        content_type=content_type,
        content=content,
        filename=filename,
        latitude=lat,
        longitude=lng,
    )
    db.session.add(entry)
    db.session.commit()

    # Background AI processing for media
    if content_type == "photo":
        tasks.submit(caption_photo_for_entry, entry.id)
    elif content_type == "audio":
        tasks.submit(transcribe_audio_for_entry, entry.id)
    elif content_type == "text":
        # Immediately reflect text entries as blog pieces
        piece = TripContent(
            trip_id=entry.trip_id,
            generated_content=entry.content or "",
            latitude=entry.latitude,
            longitude=entry.longitude,
            original_text=entry.content or "",
            entry_ids=f"[{entry.id}]",
            content_date=entry.timestamp.date(),
        )
        db.session.add(piece)
        db.session.commit()

    return {
        "id": entry.id,
        "content_type": entry.content_type,
        "content": entry.content,
        "latitude": entry.latitude,
        "longitude": entry.longitude,
        "timestamp": entry.timestamp.isoformat(),
    }, 201
