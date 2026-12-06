"""Remove everything created by test/simulate_shoppers.py.

Simulated data is tagged two ways, so nothing real is touched:
  * accounts use the email domain @sim.scent.test
  * shopping sessions use the private-use region code "ZZ"

Stock taken by simulated (non-cancelled) orders is given back before the
orders are deleted. Without --yes the command only reports what it would do.
"""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import F, Q

from apps.cart.models import Cart
from apps.catalog.models import Product
from apps.orders.models import Order, OrderItem
from apps.tracking.models import ShoppingSession

SIM_EMAIL_SUFFIX = "@sim.scent.test"
SIM_REGION = "ZZ"


class Command(BaseCommand):
    help = "Delete simulated shoppers, their sessions, orders and carts (dry run without --yes)."

    def add_arguments(self, parser):
        parser.add_argument("--yes", action="store_true", help="Actually delete (default is a dry run).")

    def handle(self, *args, **options):
        users = get_user_model().objects.filter(email__iendswith=SIM_EMAIL_SUFFIX)
        sessions = ShoppingSession.objects.filter(Q(region=SIM_REGION) | Q(user__in=users))
        orders = Order.objects.filter(user__in=users)
        restock = (
            OrderItem.objects.filter(order__in=orders.exclude(status=Order.Status.CANCELLED), product__isnull=False)
            .values_list("product_id", "quantity")
        )

        self.stdout.write(
            f"Simulated accounts: {users.count()} · sessions: {sessions.count()} · "
            f"orders: {orders.count()} · order lines to restock: {restock.count()}"
        )
        if not options["yes"]:
            self.stdout.write(self.style.WARNING("Dry run: nothing deleted. Re-run with --yes to delete."))
            return

        with transaction.atomic():
            for product_id, quantity in restock:
                Product.objects.filter(pk=product_id).update(stock=F("stock") + quantity)
            orders.delete()          # order lines cascade; coupon links are set to null
            sessions.delete()        # events and coupon decisions cascade
            Cart.objects.filter(user__in=users).delete()
            deleted_users = users.delete()[1].get(get_user_model()._meta.label, 0)
        self.stdout.write(self.style.SUCCESS(f"Deleted simulation data ({deleted_users} accounts). Stock restored."))
