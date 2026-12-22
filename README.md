# Midnight Duel

A gothic-themed Rock Paper Scissors game with configurable moves and cryptographically verifiable computer choices.

**[Play the live demo](https://frontend-production-3546a873.up.railway.app)**

![Midnight Duel gameplay](docs/arena.png)

## How to play

- Choose a move, break the wax seal and discover the computer's choice. First to three wins takes the match.
- Customize the inventory with any odd number of unique moves (minimum three). Each move beats half the preceding moves in the circular order.
- Verify the result yourself. The server commits to its move with HMAC-SHA256 before you choose, then reveals the move and secret key. Your browser independently checks the original commitment.

## Tech stack

- **Frontend:** React, TypeScript, Vite, Bootstrap 5, dnd-kit
- **Backend:** ASP.NET Core Web API (.NET 10), IMemoryCache, xUnit
- **Deployment:** Docker Compose, Nginx, Railway

## Run locally

With Docker running, clone the repository and start both services:

```bash
git clone https://github.com/theayo/Midnight-Duel.git
cd Midnight-Duel
docker compose up --build -d
```

Open [localhost:5173](http://localhost:5173) to play or [Swagger UI](http://localhost:5068/swagger/index.html) to explore the API.

Stop the services with `docker compose down`.

### Development without Docker

Requires the .NET 10 SDK and Node.js 24. Run in separate terminals from the repository root:

```bash
dotnet run --project backend/RockPaperScissors.Api --launch-profile http
```

```bash
cd frontend
npm ci
npm run dev
```

### Tests

```bash
dotnet test backend/RockPaperScissors.sln
```
