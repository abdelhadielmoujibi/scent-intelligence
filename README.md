# Scent Intelligence

The repository contains the Next.js storefront, Django REST API, and PostgreSQL database. Docker Compose runs the whole local stack.

## Start the full stack

1. Copy `.env.example` to `.env`. Set a private `DJANGO_SECRET_KEY`, database password, and admin credentials.
2. From this repository root, run:

   ```sh
   docker compose up --build
   ```

   The database starts first, Django applies migrations, and then the frontend starts after the API is healthy.
3. On a new database, create the administrator once:

   ```sh
   docker compose exec web sh -c 'python manage.py createsuperuser --noinput --username "$ADMIN_USERNAME" --email "$ADMIN_EMAIL"'
   ```

   The password is read from `ADMIN_PASSWORD` in `.env`; superusers are assigned the application `ADMIN` role. Skip this step if that admin already exists.

| Service | Address |
| --- | --- |
| Storefront | <http://localhost:3000> |
| API | <http://localhost:8000/api/> |
| API documentation | <http://localhost:8000/api/docs/> |
| Admin dashboard | <http://localhost:8000/admin/> |
| PostgreSQL | `localhost:5432` |

The browser API base URL defaults to `http://localhost:8000/api` and can be changed with `NEXT_PUBLIC_API_BASE_URL`. Django allows browser requests from the local storefront origins listed in `CORS_ALLOWED_ORIGINS`.

To stop the services, run `docker compose down`. PostgreSQL data stays in the `postgres_data` Docker volume. Removing the volume with `docker compose down -v` deletes that data.

## Backend API

- `POST /api/auth/signup/` (also `/register/`) creates a customer and returns user data plus JWT access and refresh tokens.
- `POST /api/auth/login/` (also `/token/`) accepts email and password and returns JWT tokens.
- `POST /api/auth/token/refresh/` refreshes a token; protected requests use `Authorization: Bearer <access>`.
- `GET /api/auth/me/` returns the signed-in user.
- `GET /api/categories/`, `GET /api/products/` (search with `?search=`); catalog writes require an administrator.
- `GET /api/cart/`, `POST /api/cart/items/`, `PATCH|DELETE /api/cart/items/{id}/`
- `POST /api/orders/checkout/`, `GET /api/orders/`, `GET /api/orders/{id}/`
- `PATCH /api/orders/admin/{id}/status/` (administrator only; cancellation restores stock once)
- `POST /api/tracking/sessions/`, `POST /api/tracking/events/`, `POST /api/tracking/sessions/{id}/end/`
- `POST /api/predictions/sessions/{id}/predict/` returns `503` until the ML team supplies a versioned inference artifact and feature contract. Admin summaries are at `/api/predictions/admin/predictions/` and `/api/predictions/admin/model-metrics/`.

Checkout calculates current prices on the server, locks stock rows, saves order-item snapshots, and updates inventory inside one transaction. Include the tracking `session_token` in checkout to attach the purchase outcome to that visit.

The admin home shows inventory and visitor outcome summaries. Registered visitors are shown by account; anonymous visits appear as guest sessions. Open sessions remain pending until their outcome is recorded.

The storefront currently presents its local ABIR sample catalog and browser cart. The backend API and CORS configuration are ready for the next frontend integration step; product data and cart actions have not yet been switched to the API.
