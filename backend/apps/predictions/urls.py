from django.urls import path
from .views import AdminModelMetricsView, AdminPredictionListView, SessionPredictionView

urlpatterns = [path("sessions/<int:pk>/predict/", SessionPredictionView.as_view()), path("admin/predictions/", AdminPredictionListView.as_view()), path("admin/model-metrics/", AdminModelMetricsView.as_view())]
