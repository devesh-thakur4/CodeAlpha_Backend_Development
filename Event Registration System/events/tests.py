from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Event, Registration

User = get_user_model()

FORM = {"full_name": "Asha Verma", "email": "asha@example.com", "phone": "9876543210"}


class BaseCase(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("asha", "asha@example.com", "pass12345!")
        self.other = User.objects.create_user("ravi", "ravi@example.com", "pass12345!")
        self.staff = User.objects.create_user(
            "boss", "boss@example.com", "pass12345!", is_staff=True
        )
        now = timezone.now()
        self.event = Event.objects.create(
            title="PyCon Bhopal",
            description="A community Python conference",
            location="Bhopal",
            start_time=now + timedelta(days=7),
            end_time=now + timedelta(days=7, hours=6),
            capacity=2,
        )
        self.past = Event.objects.create(
            title="Old Meetup",
            location="Indore",
            start_time=now - timedelta(days=2),
            end_time=now - timedelta(days=2) + timedelta(hours=2),
        )

    def login(self, user):
        self.client.force_authenticate(user)


class AuthTests(APITestCase):
    def test_signup_and_login(self):
        r = self.client.post(
            "/api/auth/signup/",
            {"username": "new", "email": "n@example.com", "password": "S3curePass!"},
        )
        self.assertEqual(r.status_code, 201)
        self.assertIn("token", r.data)
        r = self.client.post(
            "/api/auth/login/", {"username": "new", "password": "S3curePass!"}
        )
        self.assertEqual(r.status_code, 200)
        self.assertIn("token", r.data)

    def test_weak_password_rejected(self):
        r = self.client.post(
            "/api/auth/signup/",
            {"username": "x", "email": "x@example.com", "password": "12345678"},
        )
        self.assertEqual(r.status_code, 400)


class EventReadTests(BaseCase):
    def test_home_page_renders(self):
        r = self.client.get("/")
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, "EventHub")

    def test_list_is_public(self):
        r = self.client.get("/api/events/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["count"], 2)

    def test_upcoming_and_search_filters(self):
        r = self.client.get("/api/events/?upcoming=true")
        self.assertEqual([e["title"] for e in r.data["results"]], ["PyCon Bhopal"])
        r = self.client.get("/api/events/?search=indore")
        self.assertEqual([e["title"] for e in r.data["results"]], ["Old Meetup"])

    def test_detail(self):
        r = self.client.get(f"/api/events/{self.event.id}/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["spots_left"], 2)
        self.assertFalse(r.data["is_registered"])

    def test_non_staff_cannot_create(self):
        self.login(self.user)
        r = self.client.post("/api/events/", {})
        self.assertEqual(r.status_code, 403)

    def test_staff_can_create_and_dates_validated(self):
        self.login(self.staff)
        now = timezone.now()
        bad = {
            "title": "X",
            "location": "Y",
            "start_time": (now + timedelta(days=1)).isoformat(),
            "end_time": now.isoformat(),
        }
        self.assertEqual(self.client.post("/api/events/", bad).status_code, 400)
        good = dict(bad, end_time=(now + timedelta(days=1, hours=2)).isoformat())
        r = self.client.post("/api/events/", good)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Event.objects.get(pk=r.data["id"]).created_by, self.staff)


class RegistrationTests(BaseCase):
    def url(self, event=None):
        return f"/api/events/{(event or self.event).id}/register/"

    def test_requires_login(self):
        self.assertEqual(self.client.post(self.url(), FORM).status_code, 401)

    def test_register_success_and_detail_flags(self):
        self.login(self.user)
        r = self.client.post(self.url(), FORM)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["status"], "confirmed")
        d = self.client.get(f"/api/events/{self.event.id}/")
        self.assertTrue(d.data["is_registered"])
        self.assertEqual(d.data["spots_left"], 1)

    def test_form_validation(self):
        self.login(self.user)
        r = self.client.post(self.url(), {"full_name": "A", "email": "not-an-email"})
        self.assertEqual(r.status_code, 400)

    def test_duplicate_rejected(self):
        self.login(self.user)
        self.client.post(self.url(), FORM)
        self.assertEqual(self.client.post(self.url(), FORM).status_code, 409)

    def test_capacity_enforced(self):
        extra = User.objects.create_user("third", "t@example.com", "pass12345!")
        for u in (self.user, self.other):
            self.login(u)
            self.assertEqual(self.client.post(self.url(), FORM).status_code, 201)
        self.login(extra)
        r = self.client.post(self.url(), FORM)
        self.assertEqual(r.status_code, 409)
        self.assertIn("full", r.data["detail"])

    def test_cannot_register_for_started_event(self):
        self.login(self.user)
        self.assertEqual(self.client.post(self.url(self.past), FORM).status_code, 400)

    def test_register_nonexistent_event_returns_404(self):
        self.login(self.user)
        self.assertEqual(
            self.client.post("/api/events/99999/register/", FORM).status_code, 404
        )


class ManageRegistrationTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.reg = Registration.objects.create(
            user=self.user, event=self.event, **FORM
        )

    def test_list_only_my_registrations(self):
        Registration.objects.create(user=self.other, event=self.event, **FORM)
        self.login(self.user)
        r = self.client.get("/api/registrations/")
        self.assertEqual(r.data["count"], 1)
        self.assertEqual(r.data["results"][0]["event"]["title"], "PyCon Bhopal")

    def test_cannot_see_or_cancel_someone_elses(self):
        self.login(self.other)
        self.assertEqual(
            self.client.get(f"/api/registrations/{self.reg.id}/").status_code, 404
        )
        self.assertEqual(
            self.client.post(f"/api/registrations/{self.reg.id}/cancel/").status_code,
            404,
        )

    def test_cancel_frees_spot_and_allows_reregister(self):
        self.login(self.user)
        r = self.client.post(f"/api/registrations/{self.reg.id}/cancel/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "cancelled")
        self.assertEqual(self.event.spots_left, 2)
        # cancelling twice is an error
        self.assertEqual(
            self.client.post(f"/api/registrations/{self.reg.id}/cancel/").status_code,
            400,
        )
        # re-registering reuses the same row
        r = self.client.post(f"/api/events/{self.event.id}/register/", FORM)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Registration.objects.filter(user=self.user).count(), 1)

    def test_cannot_cancel_after_start(self):
        reg = Registration.objects.create(user=self.user, event=self.past, **FORM)
        self.login(self.user)
        self.assertEqual(
            self.client.post(f"/api/registrations/{reg.id}/cancel/").status_code, 400
        )

    def test_attendees_organizer_only(self):
        url = f"/api/events/{self.event.id}/attendees/"
        self.login(self.user)
        self.assertEqual(self.client.get(url).status_code, 403)
        self.login(self.staff)
        r = self.client.get(url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data), 1)
