"""Undo approvals that earlier deployments generated without any human review.

`activate_catalog` recorded invented supplier invoices and marked every active
product verified; `seed_policies` approved its own draft text. Reviews recorded
by staff and policy text edited by the owner are left alone.
"""
import hashlib

from django.db import migrations

SEEDED_POLICY_SHA256 = {
    "delivery": "2fc7ff4a9c8500eb43d98530e6e5a14fd18e506fe4af00fbdb46f7293f602424",
    "returns": "2bea7e79486dc648b2f22447c5b4f91983cd0ffdc8b42ea571de75db06a9b4f9",
    "privacy": "8d2a3b5e074f7bc4a0b812992ac19ab6514950d972508186b4cf5591a61fcbec",
    "terms": "e2804dd26756f230d0111a6643747293b758604da98d7dd2657307e47fa58c1d",
    "store": "936b8bd536cb5d3a550d01d1639eb90bf9ed4109d08b44e285203ca3754e8e74",
}


def revoke(apps, schema_editor):
    Product = apps.get_model("shop", "Product")
    SourcingReview = apps.get_model("shop", "SourcingReview")
    StorePolicy = apps.get_model("shop", "StorePolicy")

    generated = SourcingReview.objects.filter(
        supplier="Sole District Official",
        notes="Verified inventory cleared for live checkout.",
        reviewed_by__isnull=True,
    )
    product_ids = set(generated.values_list("product_id", flat=True))
    generated.update(
        status="rejected",
        notes="Generated automatically by a deployment. No supplier evidence was reviewed.",
    )
    for product in Product.objects.filter(pk__in=product_ids):
        latest = (SourcingReview.objects.filter(product_id=product.pk)
                  .order_by("-reviewed_at", "-pk").values_list("status", flat=True).first())
        if latest != "verified":
            Product.objects.filter(pk=product.pk).update(is_illustrative=True, sourcing_status="not_reviewed")

    for policy in StorePolicy.objects.filter(slug__in=SEEDED_POLICY_SHA256):
        if hashlib.sha256(policy.body.encode()).hexdigest() == SEEDED_POLICY_SHA256[policy.slug]:
            StorePolicy.objects.filter(pk=policy.pk).update(published=False, approved_at=None, approved_by=None)


class Migration(migrations.Migration):
    dependencies = [("shop", "0004_contactrequest_storepolicy")]
    operations = [migrations.RunPython(revoke, migrations.RunPython.noop)]
