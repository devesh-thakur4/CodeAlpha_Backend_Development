from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from events.models import Event


class Command(BaseCommand):
    help = "Create a few sample events for local testing."

    def handle(self, *args, **options):
        now = timezone.now().replace(minute=0, second=0, microsecond=0)
        samples = [
            ("Intro to Django Workshop", "Hands-on REST API session", "Bhopal", 3, 3, 30),
            ("Startup Pitch Night", "5-minute pitches, open Q&A", "Indore", 10, 4, 100),
            ("Open Source Meetup", "Casual talks and networking", "Online", 17, 2, None),
        ]
        created = 0
        for title, desc, loc, days, hours, cap in samples:
            _, was_created = Event.objects.get_or_create(
                title=title,
                defaults=dict(
                    description=desc,
                    location=loc,
                    start_time=now + timedelta(days=days),
                    end_time=now + timedelta(days=days, hours=hours),
                    capacity=cap,
                ),
            )
            created += was_created
        self.stdout.write(self.style.SUCCESS(f"Seeded {created} new event(s)."))
