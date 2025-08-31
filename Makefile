.PHONY: run test lint setup

VENV?=.venv
PY?=$(VENV)/bin/python
PIP?=$(VENV)/bin/pip
PYTEST?=$(VENV)/bin/pytest

setup:
	python3 -m venv $(VENV)
	$(PIP) install -U pip
	$(PIP) install -r requirements.txt

run:
	$(PY) -m backend.app

test:
	$(PYTEST) -q

lint:
	@echo "No linter configured; consider black/isort/flake8."

frontend-dev:
	@echo "Run: cd frontend && npm install && npm run dev"

