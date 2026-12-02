from django.urls import path
from .views import EventCreateView, SessionEndView, SessionFeaturesView, SessionListCreateView

urlpatterns = [path("sessions/", SessionListCreateView.as_view()), path("events/", EventCreateView.as_view()), path("sessions/<int:pk>/features/", SessionFeaturesView.as_view()), path("sessions/<int:pk>/end/", SessionEndView.as_view())]
