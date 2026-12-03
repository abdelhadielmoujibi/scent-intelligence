import time
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db.models import F, Max
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.tracking.models import ShoppingSession


class Command(BaseCommand):
    help = "Close sessions with no activity beyond TRACKING_SESSION_TIMEOUT_MINUTES."

    def add_arguments(self, parser):
        parser.add_argument("--loop", action="store_true", help="Run repeatedly until stopped.")
        parser.add_argument("--interval", type=int, default=60, help="Seconds between cleanup runs.")

    def handle(self, *args, **options):
        interval = max(5, options["interval"])
        while True:
            closed = self.close_expired()
            self.stdout.write(f"Closed {closed} inactive session(s).")
            if not options["loop"]:
                return
            time.sleep(interval)

    @staticmethod
    def close_expired():
        now = timezone.now()
        timeout = timedelta(minutes=getattr(settings, "TRACKING_SESSION_TIMEOUT_MINUTES", 30))
        expired = (
            ShoppingSession.objects.filter(ended_at__isnull=True, revenue__isnull=True)
            .annotate(last_activity=Coalesce(Max("events__created_at"), F("started_at")))
            .filter(last_activity__lte=now - timeout)
        )
        return expired.update(ended_at=now, revenue=False)
