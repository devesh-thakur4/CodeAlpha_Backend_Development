# Event Registration System

Django + Django REST Framework backend. Users browse events, register through a form,
and view or cancel their own registrations. Organizers manage events through the Django
admin panel (or the API, if they are staff).

## Quick start

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser      # your organizer account
python manage.py seed_events          # optional sample data
python manage.py runserver
```

- Web UI: http://127.0.0.1:8000/
- API root: http://127.0.0.1:8000/api/
- Admin panel: http://127.0.0.1:8000/admin/
- Run tests: `python manage.py test`

## Data model

| Model | Key fields |
|---|---|
| `Event` | title, description, location, start_time, end_time, capacity (optional), created_by |
| `Registration` | user, event, full_name, email, phone, notes, status (`confirmed`/`cancelled`), cancelled_at |

A user can have only one registration row per event (database unique constraint).
Cancelling keeps the row with status `cancelled`; registering again reactivates it.

## API

Authentication uses a token: send `Authorization: Token <token>`.

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup/` | none | Create account, returns token |
| POST | `/api/auth/login/` | none | Returns token |
| GET | `/api/events/` | none | Event list. `?upcoming=true`, `?search=text`, `?page=2` |
| GET | `/api/events/<id>/` | none | Event details (`is_registered` is set when logged in) |
| POST | `/api/events/<id>/register/` | user | Submit registration form |
| GET | `/api/registrations/` | user | My registrations (`?status=confirmed`) |
| GET | `/api/registrations/<id>/` | user | One of my registrations |
| POST | `/api/registrations/<id>/cancel/` | user | Cancel my registration |
| POST/PUT/PATCH/DELETE | `/api/events/...` | staff | Manage events |
| GET | `/api/events/<id>/attendees/` | staff | Attendee list for an event |

### Example

```bash
# sign up
curl -X POST localhost:8000/api/auth/signup/ -H "Content-Type: application/json" \
  -d '{"username":"asha","email":"asha@example.com","password":"S3curePass!"}'

# register for event 1
curl -X POST localhost:8000/api/events/1/register/ \
  -H "Authorization: Token <token>" -H "Content-Type: application/json" \
  -d '{"full_name":"Asha Verma","email":"asha@example.com","phone":"9876543210"}'

# my registrations
curl localhost:8000/api/registrations/ -H "Authorization: Token <token>"
```

### Rules enforced

- Duplicate registration returns `409`.
- A full event returns `409` (the event row is locked during registration, so the last spot cannot be double-booked).
- Registering for or cancelling after an event has started returns `400`.
- Users can only see and cancel their own registrations (others return `404`).
- `end_time` must be after `start_time`.

## Switching to PostgreSQL

Install `psycopg[binary]` and replace `DATABASES` in `config/settings.py`:

```python
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "events", "USER": "postgres", "PASSWORD": "...",
        "HOST": "localhost", "PORT": "5432",
    }
}
```

Then run `python manage.py migrate`.

## Before deploying

`config/settings.py` still has the generated `SECRET_KEY`, `DEBUG = True` and empty `ALLOWED_HOSTS`.
Move these to environment variables and add CORS (`django-cors-headers`) if a separate React frontend will call the API.
