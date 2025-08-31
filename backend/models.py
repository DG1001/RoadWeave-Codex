from datetime import datetime, date
from .extensions import db


class Trip(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    admin_token = db.Column(db.String(100), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    blog_content = db.Column(db.Text, default="")
    blog_language = db.Column(db.String(10), default="en")
    public_enabled = db.Column(db.Boolean, default=False)
    public_token = db.Column(db.String(100), unique=True)
    reactions_enabled = db.Column(db.Boolean, default=True)

    travelers = db.relationship("Traveler", backref="trip", lazy=True, cascade="all, delete-orphan")
    entries = db.relationship("Entry", backref="trip", lazy=True, cascade="all, delete-orphan")
    content_pieces = db.relationship(
        "TripContent", backref="trip", lazy=True, cascade="all, delete-orphan"
    )
    reactions = db.relationship(
        "PostReaction", backref="trip", lazy=True, cascade="all, delete-orphan"
    )


class Traveler(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    token = db.Column(db.String(100), unique=True, nullable=False)
    trip_id = db.Column(db.Integer, db.ForeignKey("trip.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    entries = db.relationship("Entry", backref="traveler", lazy=True)


class Entry(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey("trip.id"), nullable=False)
    traveler_id = db.Column(db.Integer, db.ForeignKey("traveler.id"), nullable=False)
    content_type = db.Column(db.String(20), nullable=False)  # text, photo, audio
    content = db.Column(db.Text)  # text or filepath
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    filename = db.Column(db.String(255))
    disabled = db.Column(db.Boolean, default=False, nullable=False)


class TripContent(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey("trip.id"), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    generated_content = db.Column(db.Text, nullable=False)
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)
    original_text = db.Column(db.Text)
    entry_ids = db.Column(db.Text)  # JSON array as text to keep simple
    content_date = db.Column(db.Date, default=date.today, nullable=False)


class PostReaction(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    trip_id = db.Column(db.Integer, db.ForeignKey("trip.id"), nullable=False)
    content_piece_id = db.Column(db.Integer, db.ForeignKey("trip_content.id"), nullable=False)
    reaction_type = db.Column(db.String(20), nullable=False)
    count = db.Column(db.Integer, default=0, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    content_piece = db.relationship(
        "TripContent", backref=db.backref("reactions", lazy=True, cascade="all, delete-orphan")
    )

    __table_args__ = (
        db.UniqueConstraint("content_piece_id", "reaction_type", name="unique_content_reaction"),
    )

