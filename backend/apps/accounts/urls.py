from django.urls import path
from .views import EmailLoginView, MeView, RegisterView

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("signup/", RegisterView.as_view(), name="signup"),
    path("login/", EmailLoginView.as_view(), name="login"),
    path("me/", MeView.as_view(), name="me"),
]
