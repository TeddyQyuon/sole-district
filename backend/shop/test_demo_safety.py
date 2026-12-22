import importlib
from pathlib import Path
from unittest.mock import patch

from django.apps import apps
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from .api import _stripe_ready
from .models import Product, SourcingReview, StorePolicy
from . import tests as baseline

LIVE = dict(STRIPE_SECRET_KEY="sk_live_fixture", STRIPE_WEBHOOK_SECRET="whsec_fixture", STRIPE_CHECKOUT_ENABLED=True,
            LIVE_COMMERCE_ENABLED=True, SAMPLE_ITEMS_SELLABLE=True, STORE_POLICIES_APPROVED=True,
            LIVE_TESTS_CONFIRMED=True, EMAIL_HOST="smtp.example.test", DEFAULT_FROM_EMAIL="shop@example.test")


class DemoSafetyTests(TestCase):
    setUp = baseline.StoreApiTests.setUp

    def make_illustrative(self):
        self.product.is_illustrative = True
        self.product.sourcing_status = "not_reviewed"
        self.product.save()

    @override_settings(**LIVE)
    def test_live_flags_never_sell_or_relabel_illustrative_items(self):
        self.make_illustrative()
        self.assertFalse(self.product.sellable)
        data = self.client.get("/api/catalog/").json()
        self.assertTrue(data["store"]["sample_catalogue"])
        self.assertTrue(data["products"][0]["illustrative"])
        self.assertEqual(data["products"][0]["sourcing_status"], "not_reviewed")

    @override_settings(**LIVE)
    def test_live_checkout_opens_only_with_a_reviewed_product(self):
        reviewer = get_user_model().objects.create_user(username="policy-reviewer")
        for slug in ["delivery", "returns", "privacy", "terms", "store"]:
            StorePolicy.objects.create(slug=slug, title=slug, body="Reviewed", published=True,
                                       approved_at=timezone.now(), approved_by=reviewer)
        with patch.dict(settings.DATABASES["default"], {"ENGINE": "django.db.backends.postgresql"}):
            self.assertTrue(_stripe_ready())
            self.make_illustrative()
            self.assertFalse(_stripe_ready())

    @override_settings(STRIPE_SECRET_KEY="sk_test_fixture", SAMPLE_ITEMS_SELLABLE=True)
    def test_sample_items_can_be_bought_with_test_keys(self):
        self.make_illustrative()
        self.assertTrue(self.product.sellable)

    def test_seeding_never_verifies_products_or_approves_policies(self):
        StorePolicy.objects.create(slug="delivery", title="Mine", body="Owner text", published=True, approved_at=timezone.now())
        call_command("seed_catalog", verbosity=0)
        call_command("seed_policies", verbosity=0)
        self.assertFalse(Product.objects.exclude(pk=self.product.pk).filter(is_illustrative=False).exists())
        self.assertEqual(SourcingReview.objects.count(), 1)
        self.assertEqual(StorePolicy.objects.get(slug="delivery").body, "Owner text")
        self.assertFalse(StorePolicy.objects.exclude(slug="delivery").filter(published=True).exists())

    def test_deployment_runs_no_activation_command(self):
        build = (Path(settings.BASE_DIR) / "vercel_build.py").read_text(encoding="utf-8")
        self.assertNotIn("activate_catalog", build)

    def test_migration_revokes_generated_reviews_and_keeps_staff_reviews(self):
        revoke = importlib.import_module("shop.migrations.0005_revoke_automated_approvals").revoke
        generated = Product.objects.create(brand=self.brand, category=self.category, name="Generated", slug="generated",
            price_cents=1000, status="active", is_illustrative=False, sourcing_status="verified")
        SourcingReview.objects.create(product=generated, supplier="Sole District Official", invoice_reference="INV-GENERATED",
            evidence_reference="https://example.test", notes="Verified inventory cleared for live checkout.", status="verified")
        StorePolicy.objects.create(slug="delivery", title="Mine", body="Owner text", published=True, approved_at=timezone.now())
        revoke(apps, None)
        generated.refresh_from_db()
        self.product.refresh_from_db()
        self.assertTrue(generated.is_illustrative)
        self.assertFalse(generated.sellable)
        self.assertEqual(generated.sourcing_reviews.get().status, "rejected")
        self.assertTrue(self.product.sellable)
        self.assertTrue(StorePolicy.objects.get(slug="delivery").published)
