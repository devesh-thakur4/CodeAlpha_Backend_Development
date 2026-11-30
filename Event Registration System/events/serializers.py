from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Event, Registration

User = get_user_model()


class SignupSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password"]

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class EventListSerializer(serializers.ModelSerializer):
    spots_left = serializers.IntegerField(read_only=True)
    is_full = serializers.BooleanField(read_only=True)

    class Meta:
        model = Event
        fields = [
            "id",
            "title",
            "location",
            "start_time",
            "end_time",
            "capacity",
            "spots_left",
            "is_full",
        ]


class EventDetailSerializer(EventListSerializer):
    confirmed_count = serializers.IntegerField(read_only=True)
    is_registered = serializers.SerializerMethodField()

    class Meta(EventListSerializer.Meta):
        fields = EventListSerializer.Meta.fields + [
            "description",
            "confirmed_count",
            "is_registered",
            "created_at",
        ]

    def get_is_registered(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return False
        return obj.registrations.filter(
            user=request.user, status=Registration.Status.CONFIRMED
        ).exists()

    def validate(self, attrs):
        start = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if start and end and end <= start:
            raise serializers.ValidationError("end_time must be after start_time.")
        return attrs


class RegistrationFormSerializer(serializers.ModelSerializer):
    """Input for the registration form (event comes from the URL, user from the token)."""

    class Meta:
        model = Registration
        fields = ["full_name", "email", "phone", "notes"]


class RegistrationSerializer(serializers.ModelSerializer):
    event = EventListSerializer(read_only=True)

    class Meta:
        model = Registration
        fields = [
            "id",
            "event",
            "full_name",
            "email",
            "phone",
            "notes",
            "status",
            "created_at",
            "cancelled_at",
        ]
        read_only_fields = fields


class AttendeeSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        model = Registration
        fields = [
            "id",
            "username",
            "full_name",
            "email",
            "phone",
            "notes",
            "status",
            "created_at",
        ]
