# Ostona backend (Django + DRF)

## Run locally

```bash
cp .env.example .env            # then set DJANGO_SECRET_KEY
docker compose up -d --wait db  # PostgreSQL 16 on 127.0.0.1:54330
uv sync
uv run python manage.py migrate
uv run python manage.py seed_demo --images ../frontend/public/images
uv run python manage.py createsuperuser   # asks for phone + password
uv run python manage.py runserver 127.0.0.1:8000
```

The Vite dev server proxies `/api` and `/media` to `:8000`, so open http://localhost:5180.
Admin: http://127.0.0.1:8000/admin/

## Tests and lint

```bash
uv run pytest --cov=apps
uvx ruff@0.14.0 check . && uvx ruff@0.14.0 format --check .
```

## API (`/api/v1/`)

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `catalog/meta/` | anyone | categories, materials, colours |
| GET | `products/` | anyone | list; `category, material, color, min, max, stock, sale, tab, q, sort, page, page_size` |
| GET | `products/facets/?category=` | anyone | counts per material/colour |
| GET | `products/{slug}/` | anyone | product detail with variants |
| POST | `checkout/quote/` | anyone | server-side totals and promo check |
| POST | `orders/` | anyone | place an order; send `Idempotency-Key` |
| POST | `orders/quick/` | anyone | one-click order (name, phone, variant) |
| GET | `me/orders/`, `me/orders/{number}/` | customer | own orders only |
| GET/PATCH | `me/` | customer | profile |
| POST | `auth/register/`, `auth/login/` | anyone | returns `access`; refresh goes in an httpOnly cookie |
| POST | `auth/refresh/`, `auth/logout/` | cookie | rotate / blacklist the refresh token |

Errors always look like `{"code": "...", "detail": "...", "fields": {...}}`.
Pricing rules live in `config/settings/base.py` (`SHOP`) and must match `frontend/src/cart.ts`.
