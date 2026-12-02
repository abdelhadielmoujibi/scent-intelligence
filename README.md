# Scent Intelligence backend

Django REST API for the perfume store, customer accounts, orders, activity tracking, and the future purchase-intention model integration.

## Start locally with Docker

1. Copy `.env.example` to `.env` and set a local secret and database password.
2. From the repository root, run `docker compose up --build`.
3. In another terminal, create the schema and an administrator:

   ```sh
   docker compose exec web python manage.py makemigrations accounts catalog cart orders tracking
   docker compose exec web python manage.py migrate
   docker compose exec web sh -c 'python manage.py createsuperuser --noinput --username "$ADMIN_USERNAME" --email "$ADMIN_EMAIL"'
   ```

   Then restart the web service if it was already running.

Set `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env` before running that command. Compose passes `ADMIN_PASSWORD` to Django's superuser command. Superusers receive the application `ADMIN` role. The API is at `http://localhost:8000/api/`; OpenAPI docs are at `/api/docs/` and Django admin is at `/admin/`.

## Initial API surface

- `POST /api/auth/signup/` (also `/register/`) creates a customer and returns `user`, `access`, and `refresh` JWTs.
- `POST /api/auth/login/` (also `/token/`) accepts `email` and `password`, and returns the user plus JWTs. Refresh with `POST /api/auth/token/refresh/`; send protected requests with `Authorization: Bearer <access>`; `GET /api/auth/me/` returns the signed-in user.
- `GET /api/categories/`, `GET /api/products/` (search with `?search=`); catalog writes require an administrator.
- `GET /api/cart/`, `POST /api/cart/items/`, `PATCH|DELETE /api/cart/items/{id}/`
- `POST /api/orders/checkout/`, `GET /api/orders/`, `GET /api/orders/{id}/`
- `PATCH /api/orders/admin/{id}/status/` (administrator only; cancellation restores stock once)
- `POST /api/tracking/sessions/`, `POST /api/tracking/events/`, `POST /api/tracking/sessions/{id}/end/`
- `POST /api/predictions/sessions/{id}/predict/` currently returns `503` until the ML team supplies a versioned inference artifact and feature contract. Administrator summaries are at `/api/predictions/admin/predictions/` and `/api/predictions/admin/model-metrics/`.

Checkout uses server-side product prices, locks stock rows during order creation, stores order-item snapshots, decrements stock in the same transaction, and empties the cart only after the order is created. Send the optional tracking `session_token` with checkout to attach the purchase outcome to that session.

The custom `accounts.User` model is configured before the first migration. Do not migrate this project using Django's default user model first.

The Django admin home shows store, inventory, and visitor summaries. Visitor sessions with `revenue=True` are shown as purchases, completed sessions with `revenue=False` as non-purchases, and unresolved outcomes remain pending. Checkout can link its outcome to a visit by sending that visit's `session_token`.
