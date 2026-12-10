from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0003_orderitem_custom_note"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="gift_wrap",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="order",
            name="gift_message",
            field=models.CharField(blank=True, default="", max_length=200),
        ),
    ]
