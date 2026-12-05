from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tracking", "0003_expand_page_type_taxonomy"),
    ]

    operations = [
        migrations.AddField(
            model_name="shoppingsession",
            name="analytics_consent",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="consent_withdrawn_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="telemetry_delivery_errors",
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="last_telemetry_error_code",
            field=models.CharField(
                blank=True,
                choices=[("NETWORK", "Network failure"), ("HTTP_4XX", "Client error response"), ("HTTP_5XX", "Server error response")],
                max_length=12,
            ),
        ),
        migrations.AddField(
            model_name="shoppingsession",
            name="last_telemetry_error_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
