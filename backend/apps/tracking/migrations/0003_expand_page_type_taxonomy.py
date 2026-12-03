from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tracking", "0002_session_features_and_page_telemetry"),
    ]

    operations = [
        migrations.AlterField(
            model_name="sessionevent",
            name="page_type",
            field=models.CharField(
                blank=True,
                choices=[
                    ("HOME", "Home"),
                    ("SEARCH", "Search"),
                    ("ADMINISTRATIVE", "Administrative"),
                    ("INFORMATIONAL", "Informational"),
                    ("PRODUCT", "Product"),
                    ("CATEGORY", "Category"),
                    ("CART", "Cart"),
                    ("CHECKOUT", "Checkout"),
                    ("ACCOUNT", "Account"),
                    ("OTHER", "Other"),
                ],
                max_length=20,
            ),
        ),
    ]
