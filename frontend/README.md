# Scent Intelligence frontend

The Next.js storefront runs as the `frontend` service in the repository's root Docker Compose project. Start the full stack from the repository root with:

```sh
docker compose up --build
```

Open the storefront at <http://localhost:3000>. The Django API is at <http://localhost:8000/api/> and the admin at <http://localhost:8000/admin/>. Set `NEXT_PUBLIC_API_BASE_URL` in the root `.env` when the API is hosted at a different browser-reachable address.

The current storefront still uses its local ABIR sample catalog and browser cart state. The backend API is available to the frontend through the configured API base URL and allows requests from the local frontend origin.

C:\Users\dell\Documents\ML_project\scent-intelligence> docker  compose up -d --build db web tracking-cleanup
[+] Building 0.1s (1/1) FINISHED                                                                                                                
 => [internal] load local bake definitions                                                                                                 0.0s
 => => reading from stdin 1.16kB                                                                                                           0.0s
failed to solve: write /var/lib/desktop-containerd/daemon/io.containerd.metadata.v1.bolt/meta.db: read-only file system


What's next:
    Debug this Compose error with Gordon → docker ai "help me fix this compose error"

C:\Users\dell\Documents\ML_project\scent-intelligence>


