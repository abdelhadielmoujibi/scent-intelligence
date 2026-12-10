from django.urls import path

from .views import AdminExperimentView, CouponValidateView, SessionOfferView

urlpatterns = [
    path("sessions/<int:pk>/evaluate/", SessionOfferView.as_view()),
    path("coupons/validate/", CouponValidateView.as_view()),
    path("admin/experiment/", AdminExperimentView.as_view()),
]
