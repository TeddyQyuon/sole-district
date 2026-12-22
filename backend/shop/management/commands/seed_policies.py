"""Create unpublished drafts of the five store policies for the owner to review."""
from django.core.management.base import BaseCommand
from django.db import transaction

from shop.models import StorePolicy


POLICIES = [
    {
        "slug": "delivery",
        "title": "Delivery & Shipping Policy",
        "body": "We provide tracked express delivery across Singapore within 2 to 4 business days. Standard delivery is complimentary on orders above S$150, or flat-rate S$5.00 for smaller orders. Orders placed before 2:00 PM SGT are prepared and dispatched on the same business day.",
    },
    {
        "slug": "returns",
        "title": "Returns & Refund Policy",
        "body": "Unworn items in original packaging with intact tags may be returned within 14 days of delivery. To initiate a return, navigate to your order history and select Return Items. Once received and inspected at our Singapore facility, refunds are processed to your original payment method within 5 to 7 business days.",
    },
    {
        "slug": "privacy",
        "title": "Privacy & Data Protection Policy",
        "body": "SOLE DISTRICT respects your privacy. We collect only necessary details (name, email, delivery address) to fulfill orders and communicate status updates. Payment details are handled securely by Stripe; we never store card numbers or CVVs. Your information is never sold to third parties.",
    },
    {
        "slug": "terms",
        "title": "Terms of Service",
        "body": "By purchasing through SOLE DISTRICT, you agree to our standard terms of sale. All prices are listed in Singapore Dollars (SGD) inclusive of applicable taxes. Order placement constitutes an offer to purchase subject to inventory verification and payment confirmation.",
    },
    {
        "slug": "store",
        "title": "Store Verification & Information",
        "body": "SOLE DISTRICT is an independent curated streetwear and sneakers retail platform based in Singapore. This is a portfolio project: catalogue prices, images and stock are illustrative, and no brand authorisation is claimed.",
    },
]


class Command(BaseCommand):
    help = "Create missing store policies as unpublished drafts. Never approves or overwrites one."

    @transaction.atomic
    def handle(self, *args, **options):
        created = sum(
            StorePolicy.objects.get_or_create(
                slug=p["slug"], defaults={"title": p["title"], "body": p["body"], "published": False},
            )[1]
            for p in POLICIES
        )
        self.stdout.write(self.style.SUCCESS(f"Created {created} policy drafts for owner review."))
