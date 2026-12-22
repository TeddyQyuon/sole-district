"""Retire the legacy bulk clearance command without altering existing data."""
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Catalogue clearance requires an individual sourcing review."

    def handle(self, *args, **options):
        raise CommandError(
            "Automatic clearance is disabled. Review sourcing and record counted stock in the merchant workspace."
        )
