FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV PORT=5000 \
    FLASK_APP=backend.app:create_app

EXPOSE 5000

CMD ["gunicorn", "backend.app:create_app()", "-b", "0.0.0.0:5000", "--workers", "2"]

