# Integrity Estimator Development Environment

This project now ships with a fully configured VS Code Dev Container so you can develop locally or in GitHub Codespaces without installing Node.js, pnpm, Docker, databases, or supporting tooling on your machine.

## One-click GitHub Codespaces setup

1. Open the repository on GitHub and click the green **Code** button.
2. Select the **Codespaces** tab and choose **Create codespace on main** (or on the feature branch you want to work from).
3. GitHub will build the container using the configuration in `.devcontainer/`. The post-create automation will then:
   - Install the project dependencies via `pnpm` (if a `setup-local` script is present).
   - Start any services defined in `docker-compose.yml` (Postgres, Redis, MinIO, etc.).
   - Configure a MinIO bucket using the `mc` client.
   - Run database migrations and seeds if scripts are defined.
   - Launch the application server in the background so it is available on port 3000.
4. Once the container is ready you can start coding immediately. The recommended VS Code extensions are automatically installed.

### Forwarded ports

The following ports are automatically published so you can access services from your browser:

| Port | Service                         |
| ---- | -------------------------------- |
| 3000 | Web application (frontend/API)   |
| 4000 | Additional API / GraphQL         |
| 8000 | Background job runner / misc     |
| 5432 | PostgreSQL                        |
| 6379 | Redis                             |
| 9000 | MinIO API                         |
| 9001 | MinIO Console                     |

Use the **Ports** panel in Codespaces to open a forwarded URL for any running service.

### Useful logs

- `/tmp/pnpm-dev.log` – output from the background application server started during the `postCreate` hook.
- `docker compose logs` – aggregate logs for infrastructure containers if you are using Docker Compose.

## Using the Dev Container locally in VS Code

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and ensure it is running.
2. Install the [VS Code Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers).
3. Clone this repository locally and open it in VS Code.
4. When prompted, choose **Reopen in Container** (or run the **Dev Containers: Reopen in Container** command from the command palette).
5. VS Code will build the container defined in `.devcontainer/Dockerfile`, attach to it, and execute the same post-create tasks described above.

## Customising the environment

- **Environment variables**: Override `MINIO_ALIAS`, `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, or `MINIO_BUCKET` in `.devcontainer/devcontainer.json` or within Codespaces secrets to point to different infrastructure.
- **Additional scripts**: Extend `.devcontainer/scripts/post-create.sh` with project-specific automation. The script is defensive and will skip steps if the corresponding tooling or scripts are absent.
- **Background services**: Add or edit `docker-compose.yml` to define the containers (Postgres, Redis, MinIO, etc.) that should run alongside your application. They will automatically be started when the workspace loads.

With this setup you can be productive immediately in both GitHub Codespaces and local Dev Containers with zero machine-specific configuration.
