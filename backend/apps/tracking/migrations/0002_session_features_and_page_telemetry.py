from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tracking", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="shoppingsession",
            name="browser",
            field=models.CharField(blank=True, max_length=32),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="operating_system",
            field=models.CharField(blank=True, max_length=32),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="region",
            field=models.CharField(blank=True, max_length=2),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="timezone_name",
            field=models.CharField(default="UTC", max_length=64),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="traffic_type",
            field=models.CharField(
                choices=[
                    ("direct", "Direct"),
                    ("organic_search", "Organic search"),
                    ("paid_search", "Paid search"),
                    ("social", "Social"),
                    ("email", "Email"),
                    ("referral", "Referral"),
                    ("campaign", "Campaign"),
                    ("other", "Other"),
                ],
                default="other",
                max_length=24,
            ),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="visitor_id_hash",
            field=models.CharField(blank=True, db_index=True, max_length=64),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="visitor_type",
            field=models.CharField(
                choices=[
                    ("New_Visitor", "New visitor"),
                    ("Returning_Visitor", "Returning visitor"),
                    ("Other", "Other"),
                ],
                default="Other",
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name="sessionevent",
            name="event_type",
            field=models.CharField(
                choices=[
                    ("PAGE_VIEW", "Page view"),
                    ("PAGE_DURATION", "Page duration"),
                    ("PRODUCT_VIEW", "Product view"),
                    ("CATEGORY_VIEW", "Category view"),
                    ("SEARCH", "Search"),
                    ("ADD_TO_CART", "Add to cart"),
                    ("REMOVE_FROM_CART", "Remove from cart"),
                    ("CHECKOUT_STARTED", "Checkout started"),
                    ("PURCHASE_COMPLETED", "Purchase completed"),
                ],
                max_length=30,
            ),
        ),
        migrations.AlterField(
            model_name="sessionevent",
            name="page_type",
            field=models.CharField(
                blank=True,
                choices=[
                    ("ADMINISTRATIVE", "Administrative"),
                    ("INFORMATIONAL", "Informational"),
                    ("PRODUCT", "Product"),
                    ("CATEGORY", "Category"),
                    ("CART", "Cart"),
                    ("CHECKOUT", "Checkout"),
                    ("OTHER", "Other"),
                ],
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="sessionevent",
            name="page_path",
            field=models.CharField(blank=True, max_length=255),
        ),
    ]
