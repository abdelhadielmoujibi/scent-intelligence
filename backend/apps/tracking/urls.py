from django.urls import path
from .views import EventCreateView, SessionConsentView, SessionEndView, SessionFeaturesView, SessionListCreateView, TelemetryDeliveryErrorView

urlpatterns = [
    path("sessions/", SessionListCreateView.as_view()),
    path("events/", EventCreateView.as_view()),
    path("delivery-errors/", TelemetryDeliveryErrorView.as_view()),
    path("sessions/<int:pk>/features/", SessionFeaturesView.as_view()),
    path("sessions/<int:pk>/end/", SessionEndView.as_view()),
    path("sessions/<int:pk>/consent/", SessionConsentView.as_view()),
]
