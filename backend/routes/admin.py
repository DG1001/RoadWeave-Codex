from flask import Blueprint, request, current_app
from flask_jwt_extended import create_access_token, jwt_required
from sqlalchemy.exc import IntegrityError
from ..extensions import db
from ..models import Trip, Traveler, Entry, TripContent, PostReaction
from ..utils import generate_token
from ..ai import start_regeneration, rebuild_content_for_trip
from .. import tasks


admin_bp = Blueprint("admin", __name__)


@admin_bp.post("/login")
def login():
    data = request.get_json(force=True, silent=True) or {}
    username = data.get("username")
    password = data.get("password")
    if username == current_app.config["ADMIN_USERNAME"] and password == current_app.config["ADMIN_PASSWORD"]:
        token = create_access_token(identity=username)
        return {"token": token}
    return {"error": "Invalid credentials"}, 401


@admin_bp.get("/trips")
@jwt_required()
def list_trips():
    trips = Trip.query.all()
    out = []
    for t in trips:
        out.append(
            {
                "id": t.id,
                "name": t.name,
                "description": t.description,
                "admin_token": t.admin_token,
                "created_at": t.created_at.isoformat(),
                "blog_language": t.blog_language,
                "public_enabled": t.public_enabled,
                "public_token": t.public_token,
                "reactions_enabled": t.reactions_enabled,
                "travelers": [
                    {"id": tr.id, "name": tr.name, "token": tr.token} for tr in t.travelers
                ],
            }
        )
    return out


@admin_bp.post("/trips")
@jwt_required()
def create_trip():
    data = request.get_json(force=True) or {}
    name = data.get("name")
    if not name:
        return {"error": "name is required"}, 400
    trip = Trip(
        name=name,
        description=data.get("description"),
        blog_language=data.get("blog_language", "en"),
        admin_token=generate_token(),
        public_token=generate_token(),
    )
    db.session.add(trip)
    db.session.commit()
    return {
        "id": trip.id,
        "name": trip.name,
        "admin_token": trip.admin_token,
        "public_token": trip.public_token,
    }, 201


@admin_bp.post("/trips/<int:trip_id>/travelers")
@jwt_required()
def add_traveler(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    data = request.get_json(force=True) or {}
    name = data.get("name")
    if not name:
        return {"error": "name is required"}, 400
    traveler = Traveler(name=name, token=generate_token(), trip=trip)
    db.session.add(traveler)
    db.session.commit()
    return {"id": traveler.id, "name": traveler.name, "token": traveler.token, "trip_id": trip.id}, 201


@admin_bp.put("/trips/<int:trip_id>/language")
@jwt_required()
def update_language(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    lang = (request.get_json(force=True) or {}).get("blog_language")
    if not lang:
        return {"error": "blog_language is required"}, 400
    trip.blog_language = lang
    db.session.commit()
    return {"message": "Language updated", "blog_language": trip.blog_language}


@admin_bp.put("/trips/<int:trip_id>/public")
@jwt_required()
def update_public(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    public_enabled = (request.get_json(force=True) or {}).get("public_enabled")
    if public_enabled is None:
        return {"error": "public_enabled is required"}, 400
    trip.public_enabled = bool(public_enabled)
    if trip.public_enabled and not trip.public_token:
        trip.public_token = generate_token()
    db.session.commit()
    return {"public_enabled": trip.public_enabled, "public_token": trip.public_token}


@admin_bp.put("/trips/<int:trip_id>/reactions")
@jwt_required()
def update_reactions(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    reactions_enabled = (request.get_json(force=True) or {}).get("reactions_enabled")
    if reactions_enabled is None:
        return {"error": "reactions_enabled is required"}, 400
    trip.reactions_enabled = bool(reactions_enabled)
    db.session.commit()
    return {"reactions_enabled": trip.reactions_enabled}


@admin_bp.delete("/trips/<int:trip_id>")
@jwt_required()
def delete_trip(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    db.session.delete(trip)
    db.session.commit()
    return {"message": "Trip deleted"}


@admin_bp.post("/trips/<int:trip_id>/regenerate-blog")
@jwt_required()
def regenerate_blog(trip_id: int):
    Trip.query.get_or_404(trip_id)
    data = request.get_json(force=False, silent=True) or {}
    replace = data.get("replace", True)
    background = data.get("background", True)

    if replace:
        # Wipe and rebuild per-entry content pieces
        if background:
            tasks.submit(rebuild_content_for_trip, trip_id)
            return {"message": "Blog recreation started", "trip_id": trip_id}
        else:
            count = rebuild_content_for_trip(trip_id)
            return {"message": "Blog recreated", "trip_id": trip_id, "pieces_created": count}
    else:
        # Append a high-level summary piece only
        start_regeneration(trip_id)
        return {"message": "Blog regeneration started", "trip_id": trip_id}


@admin_bp.post("/trips/<int:trip_id>/migrate-content")
@jwt_required()
def migrate_content(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    pieces_created = 0
    if trip.blog_content:
        piece = TripContent(
            trip_id=trip.id, generated_content=trip.blog_content or "", original_text="Legacy content"
        )
        db.session.add(piece)
        trip.blog_content = ""
        pieces_created = 1
        db.session.commit()
    return {"message": "Content migrated successfully", "pieces_created": pieces_created}


@admin_bp.get("/trips/<int:trip_id>/entries")
@jwt_required()
def list_entries(trip_id: int):
    trip = Trip.query.get_or_404(trip_id)
    out = []
    for e in trip.entries:
        out.append(
            {
                "id": e.id,
                "content_type": e.content_type,
                "content": e.content,
                "traveler_name": e.traveler.name if e.traveler else None,
                "timestamp": e.timestamp.isoformat(),
                "latitude": e.latitude,
                "longitude": e.longitude,
                "disabled": e.disabled,
            }
        )
    return {"entries": out}


@admin_bp.put("/entries/<int:entry_id>/coordinates")
@jwt_required()
def update_entry_coordinates(entry_id: int):
    e = Entry.query.get_or_404(entry_id)
    data = request.get_json(force=True) or {}
    lat = data.get("latitude")
    lng = data.get("longitude")
    if lat is None or lng is None:
        return {"error": "latitude and longitude required"}, 400
    e.latitude = float(lat)
    e.longitude = float(lng)
    db.session.commit()
    return {"id": e.id, "latitude": e.latitude, "longitude": e.longitude}


@admin_bp.put("/entries/<int:entry_id>/disabled")
@jwt_required()
def update_entry_disabled(entry_id: int):
    e = Entry.query.get_or_404(entry_id)
    disabled = (request.get_json(force=True) or {}).get("disabled")
    if disabled is None:
        return {"error": "disabled is required"}, 400
    e.disabled = bool(disabled)
    db.session.commit()
    return {"id": e.id, "disabled": e.disabled}
