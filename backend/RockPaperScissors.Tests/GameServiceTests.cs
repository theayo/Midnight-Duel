using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using RockPaperScissors.Api.Domain;
using RockPaperScissors.Api.DTOs.Responses;
using RockPaperScissors.Api.Services;

namespace RockPaperScissors.Tests;

public class GameServiceTests : IDisposable
{
    private readonly MemoryCache _cache = new(new MemoryCacheOptions());
    private readonly CryptoService _crypto = new();
    private readonly GameService _service;

    public GameServiceTests()
    {
        _service = new GameService(_cache, new GameRulesService(), _crypto, new ConfigurationBuilder().Build());
    }

    [Fact]
    public void CreatesPendingFirstRoundWithImmutableOrderedSettings()
    {
        string[] moves = [" Rock ", "Paper", "Scissors", "Moon", "Sun"];
        var commitment = _service.CreateGame(moves);
        moves[0] = "Changed";

        Game game = FindGame(commitment.GameId);
        Round round = Assert.Single(game.Rounds);

        Assert.NotEqual(Guid.Empty, game.Id);
        Assert.NotEqual(Guid.Empty, round.Id);
        Assert.Equal(1, commitment.RoundNumber);
        Assert.Equal(round.Id, commitment.RoundId);
        Assert.Equal(GameStatus.InProgress, game.Status);
        Assert.Null(game.Result);
        Assert.Equal(RoundStatus.Pending, round.Status);
        Assert.Null(round.PlayerIndex);
        Assert.Null(round.Result);
        Assert.Equal(new[] { " Rock ", "Paper", "Scissors", "Moon", "Sun" }, game.Settings.Moves);
        Assert.InRange(round.ComputerIndex, 0, 4);
        Assert.Equal(32, round.SecretKey.Length);
        Assert.Equal(_crypto.GenerateHmac(game.Settings.Moves[round.ComputerIndex], round.SecretKey), commitment.Hmac);
        Assert.Equal(commitment.Hmac, round.Hmac);
    }

    [Fact]
    public void RejectsInvalidConfigurations()
    {
        string[][] invalidMoves =
        [
            null!,
            [],
            ["Rock", "Paper"],
            ["A", "B", "C", "D"],
            ["Rock", "", "Scissors"],
            ["Rock", "  ", "Scissors"],
            ["Rock", null!, "Scissors"],
            ["Rock", "rock", "Scissors"]
        ];

        foreach (var moves in invalidMoves)
        {
            var error = Assert.Throws<GameServiceException>(() => _service.CreateGame(moves));
            Assert.Equal(400, error.StatusCode);
            Assert.Equal("invalid_moves_configuration", error.Code);
        }

        Assert.Equal(0, _cache.Count);
    }

    [Theory]
    [InlineData(0, "Draw", 0, 0)]
    [InlineData(1, "Win", 1, 0)]
    [InlineData(2, "Loss", 0, 1)]
    public void CompletesRoundAndRevealsCommitment(int offset, string result, int playerScore, int computerScore)
    {
        var commitment = _service.CreateGame(GameSettings.DefaultMoves);
        Game game = FindGame(commitment.GameId);
        Round round = Assert.Single(game.Rounds);
        int player = (round.ComputerIndex + offset) % 3;

        var response = _service.MakeMove(game.Id, round.Id, player);

        Assert.Equal(round.Id, response.RoundId);
        Assert.Equal(game.Settings.Moves[player], response.PlayerMove);
        Assert.Equal(game.Settings.Moves[round.ComputerIndex], response.ComputerMove);
        Assert.Equal(commitment.Hmac, response.Hmac);
        Assert.Matches("^[0-9a-f]{64}$", response.SecretKey);
        Assert.Equal(_crypto.GenerateHmac(response.ComputerMove, Convert.FromHexString(response.SecretKey)), response.Hmac);
        Assert.Equal(result, response.RoundResult);
        Assert.Equal(playerScore, response.PlayerScore);
        Assert.Equal(computerScore, response.ComputerScore);
        Assert.Equal("InProgress", response.GameStatus);
        Assert.Null(response.GameResult);
        Assert.Equal(RoundStatus.Completed, round.Status);
        Assert.Equal(player, round.PlayerIndex);
        Assert.Equal(response, _service.MakeMove(game.Id, round.Id, player));
    }

    [Fact]
    public void KeepsGamesIndependentAndRejectsCrossGameRound()
    {
        var first = _service.CreateGame(GameSettings.DefaultMoves);
        var second = _service.CreateGame(["A", "B", "C", "D", "E"]);
        var firstGame = FindGame(first.GameId);
        var secondGame = FindGame(second.GameId);

        Assert.NotEqual(first.GameId, second.GameId);
        Assert.NotEqual(first.RoundId, second.RoundId);
        Assert.Equal(2, _cache.Count);
        Assert.Equal(404, Assert.Throws<GameServiceException>(
            () => _service.MakeMove(second.GameId, first.RoundId, 0)).StatusCode);

        _service.MakeMove(first.GameId, first.RoundId, (firstGame.Rounds[0].ComputerIndex + 1) % 3);

        Assert.Equal(RoundStatus.Pending, Assert.Single(secondGame.Rounds).Status);
        Assert.Equal(new[] { "A", "B", "C", "D", "E" }, secondGame.Settings.Moves);
    }

    [Theory]
    [InlineData(1, "Win", 3, 0)]
    [InlineData(2, "Loss", 0, 3)]
    public void FinishesAtThreeWinsAndKeepsHistoricalResults(int offset, string result, int playerScore, int computerScore)
    {
        var commitment = _service.CreateGame(GameSettings.DefaultMoves);
        Game game = FindGame(commitment.GameId);

        var drawRound = game.Rounds[0];
        var draw = _service.MakeMove(game.Id, drawRound.Id, drawRound.ComputerIndex);
        Assert.Equal(0, draw.PlayerScore);
        Assert.Equal(0, draw.ComputerScore);

        var next = _service.StartNextRound(game.Id);
        Assert.Equal(2, next.RoundNumber);
        Round firstScoringRound = game.Rounds[^1];
        Assert.False(drawRound.SecretKey.SequenceEqual(firstScoringRound.SecretKey));
        int firstPlayer = (firstScoringRound.ComputerIndex + offset) % 3;
        var historical = _service.MakeMove(game.Id, next.RoundId, firstPlayer);
        Assert.Equal("InProgress", historical.GameStatus);

        MakeMoveResponse final = historical;
        for (int i = 0; i < 2; i++)
        {
            next = _service.StartNextRound(game.Id);
            Round round = game.Rounds[^1];
            final = _service.MakeMove(game.Id, next.RoundId, (round.ComputerIndex + offset) % 3);
            Assert.Equal(i == 0 ? "InProgress" : "Completed", final.GameStatus);
        }

        Assert.Equal(result, final.GameResult);
        Assert.Equal(playerScore, final.PlayerScore);
        Assert.Equal(computerScore, final.ComputerScore);
        Assert.Equal(GameStatus.Completed, game.Status);
        Assert.Equal(Enum.Parse<GameResult>(result), game.Result);
        Assert.Equal(4, game.Rounds.Count);

        Assert.Equal(historical, _service.MakeMove(game.Id, firstScoringRound.Id, firstPlayer));
        Assert.Equal(draw, _service.MakeMove(game.Id, drawRound.Id, drawRound.ComputerIndex));
        Assert.Equal(final, _service.MakeMove(game.Id, game.Rounds[^1].Id, game.Rounds[^1].PlayerIndex!.Value));

        var conflict = Assert.Throws<GameServiceException>(() =>
            _service.MakeMove(game.Id, firstScoringRound.Id, (firstPlayer + 1) % 3));
        Assert.Equal(409, conflict.StatusCode);
        Assert.Equal("round_already_completed", conflict.Code);

        var completed = Assert.Throws<GameServiceException>(() => _service.StartNextRound(game.Id));
        Assert.Equal(409, completed.StatusCode);
        Assert.Equal("game_already_completed", completed.Code);
    }

    [Fact]
    public void RejectsPrematureNextRoundAndInvalidRequests()
    {
        var commitment = _service.CreateGame(GameSettings.DefaultMoves);

        var pending = Assert.Throws<GameServiceException>(() => _service.StartNextRound(commitment.GameId));
        Assert.Equal(409, pending.StatusCode);
        Assert.Equal("previous_round_pending", pending.Code);

        foreach (int index in new[] { -1, 3 })
        {
            var invalid = Assert.Throws<GameServiceException>(() =>
                _service.MakeMove(commitment.GameId, commitment.RoundId, index));
            Assert.Equal(400, invalid.StatusCode);
            Assert.Equal("invalid_move_index", invalid.Code);
        }

        Assert.Equal(404, Assert.Throws<GameServiceException>(() =>
            _service.MakeMove(commitment.GameId, Guid.NewGuid(), 0)).StatusCode);
        Assert.Equal(404, Assert.Throws<GameServiceException>(() =>
            _service.MakeMove(Guid.NewGuid(), commitment.RoundId, 0)).StatusCode);
        Assert.Equal(404, Assert.Throws<GameServiceException>(() =>
            _service.StartNextRound(Guid.NewGuid())).StatusCode);

        Assert.Equal(RoundStatus.Pending, Assert.Single(FindGame(commitment.GameId).Rounds).Status);
    }

    [Fact]
    public async Task CompetingMovesCompleteRoundExactlyOnce()
    {
        var commitment = _service.CreateGame(GameSettings.DefaultMoves);
        Game game = FindGame(commitment.GameId);
        Round round = game.Rounds[0];
        int winningIndex = (round.ComputerIndex + 1) % 3;
        int losingIndex = (round.ComputerIndex + 2) % 3;
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        Task<(MakeMoveResponse? Response, GameServiceException? Error)> Attempt(int index) =>
            Task.Run(async () =>
            {
                await gate.Task;
                try
                {
                    return (_service.MakeMove(game.Id, round.Id, index), (GameServiceException?)null);
                }
                catch (GameServiceException error)
                {
                    return ((MakeMoveResponse?)null, error);
                }
            });

        var first = Attempt(winningIndex);
        var second = Attempt(losingIndex);
        gate.SetResult();
        var results = await Task.WhenAll(first, second);

        var success = Assert.Single(results, item => item.Response is not null).Response!;
        var conflict = Assert.Single(results, item => item.Error is not null).Error!;
        Assert.Equal(409, conflict.StatusCode);
        Assert.Equal("round_already_completed", conflict.Code);
        Assert.Equal(1, success.PlayerScore + success.ComputerScore);
        Assert.Equal(RoundStatus.Completed, round.Status);
        Assert.Single(game.Rounds);
        Assert.Equal(success, _service.MakeMove(game.Id, round.Id, round.PlayerIndex!.Value));
    }

    [Fact]
    public async Task ExpiredGameIsUnavailable()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string?> { ["GameStorage:Lifetime"] = "00:00:00.030" }).Build();
        var service = new GameService(_cache, new GameRulesService(), _crypto, configuration);
        var commitment = service.CreateGame(GameSettings.DefaultMoves);
        await Task.Delay(150);

        var move = Assert.Throws<GameServiceException>(() => service.MakeMove(commitment.GameId, commitment.RoundId, 0));
        Assert.Equal(404, move.StatusCode);
        Assert.Equal("game_not_found", move.Code);
        Assert.Equal(404, Assert.Throws<GameServiceException>(() => service.StartNextRound(commitment.GameId)).StatusCode);
    }

    private Game FindGame(Guid gameId) => Assert.IsType<Game>(_cache.Get($"game:{gameId}"));

    public void Dispose() => _cache.Dispose();
}
