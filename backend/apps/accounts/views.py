"""JWT auth. The access token goes in the JSON body (kept in memory by the SPA); the refresh token
only ever travels in an httpOnly, SameSite=Lax cookie scoped to /api/v1/auth/, so page scripts can't read it."""

from django.conf import settings
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import LoginIn, MeSerializer, RegisterIn


def _with_tokens(response: Response, refresh: RefreshToken) -> Response:
    response.data = {**(response.data or {}), "access": str(refresh.access_token)}
    _set_refresh_cookie(response, str(refresh))
    return response


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        settings.JWT_REFRESH_COOKIE,
        token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=settings.JWT_REFRESH_COOKIE_SECURE,
        samesite="Lax",
        path=settings.JWT_REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(settings.JWT_REFRESH_COOKIE, path=settings.JWT_REFRESH_COOKIE_PATH, samesite="Lax")


class RegisterView(APIView):
    throttle_scope = "auth"

    def post(self, request):
        data = RegisterIn(data=request.data)
        data.is_valid(raise_exception=True)
        user = data.save()
        return _with_tokens(Response({"user": MeSerializer(user).data}, status=status.HTTP_201_CREATED), RefreshToken.for_user(user))


class LoginView(APIView):
    throttle_scope = "auth"

    def post(self, request):
        data = LoginIn(data=request.data, context={"request": request})
        data.is_valid(raise_exception=True)
        user = data.validated_data["user"]
        return _with_tokens(Response({"user": MeSerializer(user).data}), RefreshToken.for_user(user))


class RefreshView(APIView):
    throttle_scope = "auth"

    def post(self, request):
        token = request.COOKIES.get(settings.JWT_REFRESH_COOKIE)
        if not token:
            return Response({"code": "not_authenticated", "detail": "No session.", "fields": {}}, status=status.HTTP_401_UNAUTHORIZED)
        ser = TokenRefreshSerializer(data={"refresh": token})
        try:
            ser.is_valid(raise_exception=True)
        except TokenError:
            response = Response(
                {"code": "token_not_valid", "detail": "Session expired.", "fields": {}}, status=status.HTTP_401_UNAUTHORIZED
            )
            _clear_refresh_cookie(response)
            return response
        response = Response({"access": ser.validated_data["access"]})
        if new_refresh := ser.validated_data.get("refresh"):  # rotation is on; old token is now blacklisted
            _set_refresh_cookie(response, new_refresh)
        return response


class LogoutView(APIView):
    def post(self, request):
        if token := request.COOKIES.get(settings.JWT_REFRESH_COOKIE):
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass  # already invalid; logging out is still successful
        response = Response(status=status.HTTP_204_NO_CONTENT)
        _clear_refresh_cookie(response)
        return response


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "patch"]

    def get_object(self):
        return self.request.user
