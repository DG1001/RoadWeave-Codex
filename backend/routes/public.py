from flask import Blueprint, request
from ..extensions import db
from ..models import Trip, TripContent, PostReaction


public_bp = Blueprint("public", __name__)


@public_bp.get("/<token>")
def get_public_trip(token: str):
    trip = Trip.query.filter_by(public_token=token, public_enabled=True).first()
    if not trip:
        return {"error": "Invalid token or public access disabled"}, 404
    return {
        "trip": {
            "id": trip.id,
            "name": trip.name,
            "description": trip.description,
            "reactions_enabled": trip.reactions_enabled,
        }
    }


@public_bp.get("/<token>/content")
def get_public_content(token: str):
    trip = Trip.query.filter_by(public_token=token, public_enabled=True).first()
    if not trip:
        return {"error": "Invalid token or public access disabled"}, 404
    pieces = (
        TripContent.query.filter_by(trip_id=trip.id).order_by(TripContent.timestamp.desc()).all()
    )
    return {
        "content_pieces": [
            {
                "id": p.id,
                "generated_content": p.generated_content,
                "timestamp": p.timestamp.isoformat(),
                "latitude": p.latitude,
                "longitude": p.longitude,
                "content_date": p.content_date.isoformat(),
            }
            for p in pieces
        ]
    }


@public_bp.get("/<token>/content/calendar")
def get_public_calendar(token: str):
    trip = Trip.query.filter_by(public_token=token, public_enabled=True).first()
    if not trip:
        return {"error": "Invalid token or public access disabled"}, 404
    rows = (
        db.session.query(TripContent.content_date, db.func.count(TripContent.id))
        .filter(TripContent.trip_id == trip.id)
        .group_by(TripContent.content_date)
        .all()
    )
    return {d.isoformat(): c for d, c in rows}


@public_bp.get("/<token>/content/date/<date_str>")
def get_public_content_by_date(token: str, date_str: str):
    trip = Trip.query.filter_by(public_token=token, public_enabled=True).first()
    if not trip:
        return {"error": "Invalid token or public access disabled"}, 404
    from datetime import datetime

    try:
        dt = datetime.fromisoformat(date_str).date()
    except ValueError:
        return {"error": "Invalid date format, expected YYYY-MM-DD"}, 400
    pieces = TripContent.query.filter_by(trip_id=trip.id, content_date=dt).all()
    return {
        "content_pieces": [
            {
                "id": p.id,
                "generated_content": p.generated_content,
                "timestamp": p.timestamp.isoformat(),
            }
            for p in pieces
        ]
    }


@public_bp.get("/<token>/reactions/<int:content_id>")
def get_reactions(token: str, content_id: int):
    trip = Trip.query.filter_by(public_token=token, public_enabled=True).first()
    if not trip:
        return {"error": "Invalid token or public access disabled"}, 404
    reactions = PostReaction.query.filter_by(content_piece_id=content_id).all()
    result = {r.reaction_type: r.count for r in reactions}
    # ensure keys exist
    for k in ["like", "applause", "support", "love", "insightful", "funny"]:
        result.setdefault(k, 0)
    return result


@public_bp.post("/<token>/reactions/<int:content_id>")
def add_reaction(token: str, content_id: int):
    trip = Trip.query.filter_by(public_token=token, public_enabled=True).first()
    if not trip or not trip.reactions_enabled:
        return {"error": "Reactions disabled or invalid token"}, 400
    data = request.get_json(force=True) or {}
    reaction_type = data.get("reaction_type")
    if reaction_type not in {"like", "applause", "support", "love", "insightful", "funny"}:
        return {"error": "Invalid reaction_type"}, 400
    reaction = PostReaction.query.filter_by(
        content_piece_id=content_id, reaction_type=reaction_type
    ).first()
    if not reaction:
        reaction = PostReaction(
            trip_id=trip.id, content_piece_id=content_id, reaction_type=reaction_type, count=0
        )
        db.session.add(reaction)
    reaction.count += 1
    db.session.commit()
    return {"message": "Reaction added", "reaction_type": reaction_type, "new_count": reaction.count}

