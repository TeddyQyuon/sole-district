import os
from unittest.mock import patch

from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings

import vercel_build
from .models import Brand, Category, Product, ProductVariant, SourcingReview, StorePolicy


class StorefrontTests(TestCase):
    def setUp(self):
        self.product = Product.objects.create(
            brand=Brand.objects.create(name="Example", slug="example"),
            category=Category.objects.create(name="Sneakers", slug="sneakers"),
            name="Runner", slug="runner", status="active", price_cents=15000,
        )
        self.variant = ProductVariant.objects.create(product=self.product, sku="RUN-8", size="8")

    @override_settings(LIVE_COMMERCE_ENABLED=True, SAMPLE_ITEMS_SELLABLE=True)
    def test_settings_do_not_certify_samples(self):
        data = self.client.get("/api/catalog/").json()
        item = data["products"][0]
        self.assertTrue(data["store"]["sample_catalogue"])
        self.assertTrue(item["illustrative"])
        self.assertFalse(item["sellable"])
        self.assertFalse(item["variants"][0]["sellable"])
        self.assertEqual(item["sourcing_status"], "not_reviewed")

    def test_previous_automatic_reviews_do_not_enable_purchase(self):
        self.product.is_illustrative = False
        self.product.sourcing_status = "verified"
        self.product.save()
        SourcingReview.objects.create(
            product=self.product, supplier="Sole District Official", status="verified",
            notes="Verified inventory cleared for live checkout.", invoice_reference="INV-RUNNER",
        )
        self.assertFalse(self.product.sellable)
        item = self.client.get("/api/catalog/").json()["products"][0]
        self.assertFalse(item["sellable"])
        self.assertEqual(item["sourcing_status"], "not_reviewed")

    def test_seeding_preserves_existing_policies_and_stock(self):
        policy = StorePolicy.objects.create(slug="delivery", title="Custom", body="Merchant copy")
        call_command("seed_policies")
        policy.refresh_from_db()
        self.assertEqual(policy.body, "Merchant copy")
        self.assertFalse(StorePolicy.objects.filter(published=True).exists())
        with self.assertRaises(CommandError):
            call_command("activate_catalog")
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock_on_hand, 0)
        self.assertFalse(SourcingReview.objects.exists())

    @patch.dict(os.environ, {"VERCEL_ENV": "preview"})
    @patch("vercel_build.psycopg.connect")
    def test_preview_does_not_connect_to_database(self, connect):
        vercel_build.main()
        connect.assert_not_called()

    @patch.dict(os.environ, {"VERCEL_ENV": "production", "DATABASE_URL": "unused", "DJANGO_SECRET_KEY": "unused"})
    @patch("vercel_build.psycopg.connect")
    @patch("vercel_build.execute_from_command_line")
    def test_production_build_never_seeds_store_data(self, execute, connect):
        vercel_build.main()
        self.assertEqual([call.args[0][1] for call in execute.call_args_list],
                         ["check", "migrate", "bootstrap_roles", "bootstrap_owner"])
