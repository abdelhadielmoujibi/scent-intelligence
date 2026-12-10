# Scent Intelligence frontend

The Next.js storefront runs as the `frontend` service in the repository's root Docker Compose project. Start the full stack from the repository root with:

```sh
docker compose up --build
```

Open the storefront at <http://localhost:3000>. The Django API is at <http://localhost:8000/api/> and the admin at <http://localhost:8000/admin/>.

The browser calls same-origin Next.js API routes (`src/app/api/`), which proxy to Django at `BACKEND_API_URL` (set to `http://web:8000` in Compose). The storefront reads products from the Django catalog and matches bundled artwork by product slug. The local ABIR sample catalog is used only as a labeled fallback when the backend is unreachable.
