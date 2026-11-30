from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Event, Registration
from .serializers import (
    AttendeeSerializer,
    EventDetailSerializer,
    EventListSerializer,
    RegistrationFormSerializer,
    RegistrationSerializer,
    SignupSerializer,
)


class IsOrganizerOrReadOnly(permissions.BasePermission):
    """Anyone can read events; only staff (organizers) can create/edit/delete."""

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_staff)


class SignupView(generics.CreateAPIView):
    serializer_class = SignupSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {"user": serializer.data, "token": token.key},
            status=status.HTTP_201_CREATED,
        )


class LoginView(ObtainAuthToken):
    """POST username + password, get back a token."""

    def post(self, request, *args, **kwargs):
        serializer = self.serializer_class(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key, "is_staff": user.is_staff})


class EventViewSet(viewsets.ModelViewSet):
    """
    list      GET    /api/events/                   (?upcoming=true, ?search=)
    retrieve  GET    /api/events/<id>/
    register  POST   /api/events/<id>/register/     (auth required)
    attendees GET    /api/events/<id>/attendees/    (organizers only)
    create/update/delete are organizer-only.
    """

    permission_classes = [IsOrganizerOrReadOnly]

    def get_queryset(self):
        qs = Event.objects.all()
        params = self.request.query_params
        if params.get("upcoming", "").lower() in ("1", "true", "yes"):
            qs = qs.filter(start_time__gte=timezone.now())
        search = params.get("search")
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(location__icontains=search)
            )
        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return EventListSerializer
        if self.action == "register":
            return RegistrationFormSerializer
        if self.action == "attendees":
            return AttendeeSerializer
        return EventDetailSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[permissions.IsAuthenticated],
    )
    def register(self, request, pk=None):
        form = RegistrationFormSerializer(data=request.data)
        form.is_valid(raise_exception=True)

        with transaction.atomic():
            # Lock the event row so two people can't take the last spot at once.
            event = get_object_or_404(Event.objects.select_for_update(), pk=pk)

            if event.has_started:
                return Response(
                    {"detail": "This event has already started."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            existing = Registration.objects.filter(
                user=request.user, event=event
            ).first()
            if existing and existing.status == Registration.Status.CONFIRMED:
                return Response(
                    {"detail": "You are already registered for this event."},
                    status=status.HTTP_409_CONFLICT,
                )

            if event.is_full:
                return Response(
                    {"detail": "This event is full."},
                    status=status.HTTP_409_CONFLICT,
                )

            if existing:  # re-register after a cancellation
                for field, value in form.validated_data.items():
                    setattr(existing, field, value)
                existing.status = Registration.Status.CONFIRMED
                existing.cancelled_at = None
                existing.save()
                registration = existing
            else:
                registration = form.save(user=request.user, event=event)

        return Response(
            RegistrationSerializer(registration).data, status=status.HTTP_201_CREATED
        )

    @action(
        detail=True,
        methods=["get"],
        permission_classes=[permissions.IsAdminUser],
    )
    def attendees(self, request, pk=None):
        event = self.get_object()
        qs = event.registrations.select_related("user")
        return Response(AttendeeSerializer(qs, many=True).data)


class MyRegistrationViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    """
    list      GET  /api/registrations/            (the current user's registrations)
    retrieve  GET  /api/registrations/<id>/
    cancel    POST /api/registrations/<id>/cancel/
    """

    serializer_class = RegistrationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Registration.objects.filter(user=self.request.user).select_related(
            "event"
        )
        status_filter = self.request.query_params.get("status")
        if status_filter in Registration.Status.values:
            qs = qs.filter(status=status_filter)
        return qs

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        registration = self.get_object()  # scoped to the current user
        if registration.status == Registration.Status.CANCELLED:
            return Response(
                {"detail": "Registration is already cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if registration.event.has_started:
            return Response(
                {"detail": "Cannot cancel after the event has started."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        registration.cancel()
        return Response(RegistrationSerializer(registration).data)
