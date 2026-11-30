from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import EventViewSet, LoginView, MyRegistrationViewSet, SignupView

router = DefaultRouter()
router.register("events", EventViewSet, basename="event")
router.register("registrations", MyRegistrationViewSet, basename="registration")

urlpatterns = [
    path("auth/signup/", SignupView.as_view(), name="signup"),
    path("auth/login/", LoginView.as_view(), name="login"),
    path("", include(router.urls)),
]
