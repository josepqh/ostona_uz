from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve

from apps.accounts import views as auth
from apps.catalog import views as catalog
from apps.orders import views as orders

admin.site.site_header = "Ostona admin"

api = [
    path("health/", lambda r: JsonResponse({"status": "ok"})),
    path("catalog/meta/", catalog.CatalogMetaView.as_view()),
    path("products/", catalog.ProductListView.as_view()),
    path("products/facets/", catalog.FacetsView.as_view()),
    path("products/<slug:slug>/", catalog.ProductDetailView.as_view()),
    path("checkout/quote/", orders.QuoteView.as_view()),
    path("orders/", orders.OrderCreateView.as_view()),
    path("orders/quick/", orders.QuickOrderView.as_view()),
    path("me/orders/", orders.MyOrdersView.as_view()),
    path("me/orders/<str:number>/", orders.MyOrderDetailView.as_view()),
    path("me/", auth.MeView.as_view()),
    path("auth/register/", auth.RegisterView.as_view()),
    path("auth/login/", auth.LoginView.as_view()),
    path("auth/refresh/", auth.RefreshView.as_view()),
    path("auth/logout/", auth.LogoutView.as_view()),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api)),
]
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
elif settings.SERVE_MEDIA:
    urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})]
