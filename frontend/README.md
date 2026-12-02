# Scent Intelligence frontend

The Next.js storefront runs as the `frontend` service in the repository's root Docker Compose project. Start the full stack from the repository root with:

```sh
docker compose up --build
```

Open the storefront at <http://localhost:3000>. The Django API is at <http://localhost:8000/api/> and the admin at <http://localhost:8000/admin/>. Set `NEXT_PUBLIC_API_BASE_URL` in the root `.env` when the API is hosted at a different browser-reachable address.

The current storefront still uses its local ABIR sample catalog and browser cart state. The backend API is available to the frontend through the configured API base URL and allows requests from the local frontend origin.
