from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0002_order_checkout_idempotency"),
    ]

    operations = [
        migrations.AddField(
            model_name="orderitem",
            name="custom_note",
            field=models.CharField(blank=True, default="", max_length=120),
        ),
    ]
