from django.db import models


class SessionOffer(models.Model):
    """One model-driven coupon decision per shopping session.

    The decision is made once, while the visit is in progress. Visitors the
    model predicts will not buy are randomly split between a coupon
    (TREATMENT) and no coupon (CONTROL) so the coupon's real effect can be
    measured. Predicted buyers are NOT_TARGETED and never get a coupon.
    """

    class Arm(models.TextChoices):
        TREATMENT = "TREATMENT", "Coupon shown"
        CONTROL = "CONTROL", "Control (no coupon)"
        NOT_TARGETED = "NOT_TARGETED", "Predicted buyer (no coupon)"

    session = models.OneToOneField(
        "tracking.ShoppingSession", on_delete=models.CASCADE, related_name="offer"
    )
    arm = models.CharField(max_length=12, choices=Arm.choices)
    # In-session model output at decision time. Kept separate from the
    # session's own prediction fields, which describe completed sessions.
    purchase_probability = models.DecimalField(max_digits=5, decimal_places=4)
    predicted_purchase = models.BooleanField()
    model_version = models.CharField(max_length=50)
    code = models.CharField(max_length=20, unique=True, null=True, blank=True)
    percent_off = models.PositiveSmallIntegerField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    redeemed_at = models.DateTimeField(null=True, blank=True)
    redeemed_order = models.OneToOneField(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="coupon_offer",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        constraints = [
            models.CheckConstraint(
                condition=models.Q(percent_off__isnull=True)
                | (models.Q(percent_off__gte=1) & models.Q(percent_off__lte=90)),
                name="offer_percent_off_range",
            ),
            models.CheckConstraint(
                condition=~models.Q(arm="TREATMENT") | models.Q(code__isnull=False),
                name="offer_treatment_has_code",
            ),
        ]

    def __str__(self):
        return f"Session #{self.session_id} · {self.get_arm_display()}"
