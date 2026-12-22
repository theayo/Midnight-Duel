# Itransition Internship Task #4

Configurable Rock Paper Scissors. This repository contains the ASP.NET Core API, its xUnit test project, and the React frontend.

## Project structure

```text
t_4/
├── backend/
│   ├── RockPaperScissors.sln
│   ├── RockPaperScissors.Api/
│   └── RockPaperScissors.Tests/
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
├── compose.yaml
├── .gitignore
└── README.md
```

## Prerequisites for running without Docker

- .NET 10 SDK (LTS).
- Node.js 24 LTS and npm (verified with Node.js 24.11.1 and npm 11.6.2).

## Local development

Run the backend and frontend in separate terminals.

### Backend

From the repository root:

```sh
cd backend
dotnet restore
dotnet run --project RockPaperScissors.Api --launch-profile http
```

- API base URL: <http://localhost:5068>
- Swagger UI: <http://localhost:5068/swagger/index.html>
- OpenAPI document: <http://localhost:5068/openapi/v1.json>

### Frontend

From the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. Bootstrap 5 CSS is loaded by the React entry point.

The Vite development server proxies requests beginning with `/api` to `http://localhost:5068`. Development CORS permits the frontend origin `http://localhost:5173`. Both servers use local HTTP, and Swagger UI and OpenAPI are enabled in the ASP.NET Core Development environment.

## Run with Docker

With Docker Engine and Docker Compose running, execute from the repository root:

```sh
docker compose up --build -d
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:5068>
- Swagger UI: <http://localhost:5068/swagger/index.html>
- OpenAPI document: <http://localhost:5068/openapi/v1.json>

The API is published into an ASP.NET Core runtime image. The React application is built with Node.js 24 and served by Nginx, which forwards `/api` requests to the backend over the Compose network. Compose enables the ASP.NET Core Development environment for local Swagger/OpenAPI access. Published ports are bound to localhost.

View logs and stop the containers:

```sh
docker compose logs -f
docker compose down
```

Run `docker compose up --build -d` again after source changes to rebuild the images.

## Run on Railway

The Railway deployment uses the same Dockerfiles as local Compose, with two services in one project. Railway links them over its private network.

- Public frontend: <https://frontend-production-3546a873.up.railway.app>
- `backend` uses `backend/Dockerfile`, listens on port `8080`, and runs with `ASPNETCORE_ENVIRONMENT=Production`. It has a private domain only.
- `frontend` uses `frontend/Dockerfile`, listens on port `80`, and has `BACKEND_URL=http://backend.railway.internal:8080`. Nginx resolves the backend address at runtime and proxies `/api` requests.

Authenticate with `railway login` and link the existing `midnight-arena` project with `railway link` if necessary. From the repository root, redeploy the changed service using:

```sh
railway up ./backend --path-as-root --service backend
railway up ./frontend --path-as-root --service frontend
```

The Railway Free plan allows the containers to sleep when idle, so the first request after inactivity may need time to start both services.

## Build and test

Run from the repository root:

```sh
dotnet build backend/RockPaperScissors.sln
dotnet test backend/RockPaperScissors.sln
```

The xUnit project covers game rules, cryptography, session storage, concurrency, and the HTTP API.

```sh
cd frontend
npm ci
npm run build
npm run lint
```

The frontend renders an interactive gothic-style arena with score candles, move selection, sealed commitments, verification, rules wheel, and drag-and-drop inventory. Game data flows through the `GameService` interface in `frontend/src/game/types.ts`. In HTTP mode, scores and game results come from the API. The inventory supports keyboard and pointer drag-and-drop, adding and removing pairs, and saving a move order to start a new match. Mock mode remains available for a standalone demonstration using fixed rounds and verification fixtures.

## Frontend API integration

`VITE_GAME_SERVICE` selects the implementation in `frontend/src/game/gameService.ts`. The default is `http` for Vite, Docker Compose, and the frontend Dockerfile. For a standalone mock demonstration, set `VITE_GAME_SERVICE=mock` before starting Vite or building the frontend. For example, in PowerShell from `frontend/`:

```powershell
$env:VITE_GAME_SERVICE = 'mock'
npm run dev
```

Docker Compose connects the frontend to the backend automatically with `docker compose up --build -d`. To override the mode for Compose, set the environment variable before rebuilding. On Railway, HTTP mode uses the same Dockerfile and requires the backend proxy address described above. The relative `/api/games` URL uses the configured Vite or Nginx API proxy.

The HTTP implementation uses the camel-case JSON DTOs in `frontend/src/game/apiDtos.ts` and calls:

- `POST /api/games` with `{ moves: [...] }` to initialize a match.
- `POST /api/games/{gameId}/rounds/{roundId}/move` with `{ moveIndex }` to reveal a round.
- `POST /api/games/{gameId}/rounds` to obtain the following commitment.

The frontend uses zero-based move indices in the configured move order, API-provided scores and round results, and the original commitment received before the reveal. Because the C# result fields are currently strings, the HTTP adapter accepts `Win`, `Loss`, `Draw`, `PlayerWin`, `ComputerWin` and their explicit naming variants. It expects a null `gameResult` during an ongoing match and a player or computer victory when the match finishes. These mappings are centralized in `httpGameService.ts`. The match target remains three wins.

The rules wheel derives the cyclic relationships from the current ordered inventory. HMAC verification uses the browser Web Crypto API to calculate HMAC-SHA256 from the revealed move and secret key, then compares it with the commitment received before the player chose a move. This works on localhost and HTTPS. Games are stored in memory on the backend, with an absolute lifetime of one hour by default (`GameStorage:Lifetime`).
