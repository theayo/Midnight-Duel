using System.Security.Cryptography;
using Microsoft.Extensions.Caching.Memory;
using RockPaperScissors.Api.Domain;
using RockPaperScissors.Api.DTOs.Responses;
using RockPaperScissors.Api.Services.Abstractions;

namespace RockPaperScissors.Api.Services;

public sealed class GameService : IGameService
{
    private readonly IMemoryCache _cache;
    private readonly IGameRulesService _rules;
    private readonly ICrypto _crypto;
    private readonly TimeSpan _gameLifetime;

    public GameService(IMemoryCache cache, IGameRulesService rules, ICrypto crypto, IConfiguration configuration)
    {
        _cache = cache;
        _rules = rules;
        _crypto = crypto;
        _gameLifetime = configuration.GetValue("GameStorage:Lifetime", TimeSpan.FromHours(1));

        if (_gameLifetime <= TimeSpan.Zero)
            throw new InvalidOperationException("GameStorage:Lifetime must be positive.");
    }

    public RoundCommitmentResponse CreateGame(IReadOnlyList<string> moves)
    {
        GameSettings settings;
        try
        {
            settings = new GameSettings(moves);
        }
        catch (ArgumentException exception)
        {
            throw new GameServiceException(StatusCodes.Status400BadRequest, "invalid_moves_configuration", exception.Message);
        }

        var game = new Game(settings);
        lock (game.SyncRoot)
        {
            Round round = CreateRound(game.Settings);
            game.AddRound(round);
            _cache.Set(GetCacheKey(game.Id), game, _gameLifetime);
            return ToCommitmentResponse(game, round);
        }
    }

    public MakeMoveResponse MakeMove(Guid gameId, Guid roundId, int moveIndex)
    {
        return WithGame(gameId, game =>
        {
            Round? round = game.Rounds.FirstOrDefault(candidate => candidate.Id == roundId);
            if (round is null)
            {
                throw new GameServiceException(StatusCodes.Status404NotFound, "round_not_found", "The round was not found in this game.");
            }

            if (moveIndex < 0 || moveIndex >= game.Settings.Moves.Count)
            {
                throw new GameServiceException(StatusCodes.Status400BadRequest, "invalid_move_index", "The move index is out of range.");
            }

            if (round.Status == RoundStatus.Completed)
            {
                if (round.PlayerIndex != moveIndex)
                {
                    throw new GameServiceException(StatusCodes.Status409Conflict, "round_already_completed", "This round has already been completed with a different move.");
                }

                return ToMoveResponse(game, round);
            }

            EnsureGameInProgress(game);
            GameResult result = _rules.DetermineResult(moveIndex, round.ComputerIndex, game.Settings.Moves.Count);
            game.CompleteRound(round, moveIndex, result);

            return ToMoveResponse(game, round);
        });
    }

    public RoundCommitmentResponse StartNextRound(Guid gameId)
    {
        return WithGame(gameId, game =>
        {
            EnsureGameInProgress(game);
            if (game.Rounds[^1].Status != RoundStatus.Completed)
            {
                throw new GameServiceException(StatusCodes.Status409Conflict, "previous_round_pending", "Complete the current round before starting the next one.");
            }

            Round round = CreateRound(game.Settings);
            game.AddRound(round);
            return ToCommitmentResponse(game, round);
        });
    }

    private Round CreateRound(GameSettings settings)
    {
        int computerIndex = RandomNumberGenerator.GetInt32(settings.Moves.Count);
        byte[] secretKey = _crypto.GenerateSecretKey();
        string hmac = _crypto.GenerateHmac(settings.Moves[computerIndex], secretKey);

        return new Round(computerIndex, hmac, secretKey);
    }

    private T WithGame<T>(Guid gameId, Func<Game, T> operation)
    {
        string cacheKey = GetCacheKey(gameId);
        if (!_cache.TryGetValue<Game>(cacheKey, out var game) || game is null)
            throw GameNotFound();

        lock (game.SyncRoot)
        {
            // A game may have expired while this request was waiting for its lock.
            if (!_cache.TryGetValue<Game>(cacheKey, out var currentGame) || !ReferenceEquals(currentGame, game))
                throw GameNotFound();

            return operation(game);
        }
    }

    private static string GetCacheKey(Guid gameId) => $"game:{gameId}";

    private static GameServiceException GameNotFound() =>
        new(StatusCodes.Status404NotFound, "game_not_found", "The game was not found or has expired.");

    private static void EnsureGameInProgress(Game game)
    {
        if (game.Status == GameStatus.Completed)
        {
            throw new GameServiceException(StatusCodes.Status409Conflict, "game_already_completed", "The game has already been completed.");
        }
    }

    private static RoundCommitmentResponse ToCommitmentResponse(Game game, Round round) =>
        new(game.Id, round.Id, game.Rounds.Count, round.Hmac);

    private static MakeMoveResponse ToMoveResponse(Game game, Round round)
    {
        var (playerScore, computerScore) = game.GetScoreThrough(round);
        GameResult? gameResult = Game.DetermineMatchResult(playerScore, computerScore);
        GameStatus gameStatus = gameResult.HasValue ? GameStatus.Completed : GameStatus.InProgress;

        return new MakeMoveResponse(
            round.Id,
            game.Settings.Moves[round.PlayerIndex!.Value],
            game.Settings.Moves[round.ComputerIndex],
            round.Hmac,
            Convert.ToHexStringLower(round.SecretKey),
            round.Result!.Value.ToString(),
            playerScore,
            computerScore,
            gameStatus.ToString(),
            gameResult?.ToString()
        );
    }
}
