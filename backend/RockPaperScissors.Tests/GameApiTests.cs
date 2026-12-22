using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using RockPaperScissors.Api.Domain;
using RockPaperScissors.Api.DTOs.Requests;
using RockPaperScissors.Api.DTOs.Responses;

namespace RockPaperScissors.Tests;

public class GameApiTests : IClassFixture<WebApplicationFactory<Program>>, IDisposable
{
    private readonly HttpClient _client;
    private readonly IMemoryCache _cache;

    public GameApiTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
        _cache = factory.Services.GetRequiredService<IMemoryCache>();
    }

    [Fact]
    public async Task CommitmentExposesOnlyPublicFieldsAndRevealVerifiesIt()
    {
        string[] moves = [" Rock ", "Луна 🌙", "Scissors", "Sun", "Star"];
        using var created = await _client.PostAsJsonAsync("/api/games", new CreateGameRequest(moves));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        using var json = JsonDocument.Parse(await created.Content.ReadAsStringAsync());
        string[] names = json.RootElement.EnumerateObject().Select(property => property.Name).Order().ToArray();
        Assert.Equal(new[] { "gameId", "hmac", "roundId", "roundNumber" }, names);
        var commitment = Assert.IsType<RoundCommitmentResponse>(
            await created.Content.ReadFromJsonAsync<RoundCommitmentResponse>());

        Assert.Equal(1, commitment.RoundNumber);
        Assert.Matches("^[0-9a-f]{64}$", commitment.Hmac);
        var path = MovePath(commitment);

        using var completed = await _client.PostAsJsonAsync(path, new MakeMoveRequest(0));
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
        var reveal = Assert.IsType<MakeMoveResponse>(await completed.Content.ReadFromJsonAsync<MakeMoveResponse>());

        Assert.Equal(commitment.RoundId, reveal.RoundId);
        Assert.Equal(moves[0], reveal.PlayerMove);
        Assert.Contains(reveal.ComputerMove, moves);
        Assert.Equal(commitment.Hmac, reveal.Hmac);
        var computed = Convert.ToHexStringLower(HMACSHA256.HashData(
            Convert.FromHexString(reveal.SecretKey), Encoding.UTF8.GetBytes(reveal.ComputerMove)));
        Assert.Equal(commitment.Hmac, computed);
        Assert.Contains(reveal.RoundResult, new[] { "Win", "Loss", "Draw" });
        Assert.Equal("InProgress", reveal.GameStatus);
        Assert.Null(reveal.GameResult);

        using var repeated = await _client.PostAsJsonAsync(path, new MakeMoveRequest(0));
        Assert.Equal(HttpStatusCode.OK, repeated.StatusCode);
        Assert.Equal(reveal, await repeated.Content.ReadFromJsonAsync<MakeMoveResponse>());

        using var conflicting = await _client.PostAsJsonAsync(path, new MakeMoveRequest(1));
        await AssertProblem(conflicting, HttpStatusCode.Conflict, "round_already_completed");

        using var next = await _client.PostAsync($"/api/games/{commitment.GameId}/rounds", null);
        Assert.Equal(HttpStatusCode.Created, next.StatusCode);
        var second = Assert.IsType<RoundCommitmentResponse>(
            await next.Content.ReadFromJsonAsync<RoundCommitmentResponse>());
        Assert.Equal(commitment.GameId, second.GameId);
        Assert.Equal(2, second.RoundNumber);
        Assert.NotEqual(commitment.RoundId, second.RoundId);
    }

    [Fact]
    public async Task UsesDefaultMovesWhenOmitted()
    {
        var commitment = await CreateGame();
        Assert.Equal(new[] { "Rock", "Paper", "Scissors" }, FindGame(commitment.GameId).Settings.Moves);
    }

    [Theory]
    [InlineData("{\"moves\":[]}")]
    [InlineData("{\"moves\":[\"A\",\"B\"]}")]
    [InlineData("{\"moves\":[\"A\",\"B\",\"C\",\"D\"]}")]
    [InlineData("{\"moves\":[\"A\",\"a\",\"C\"]}")]
    [InlineData("{\"moves\":[\"A\",\"\",\"C\"]}")]
    [InlineData("{\"moves\":[\"A\",\"  \",\"C\"]}")]
    [InlineData("{\"moves\":[\"A\",null,\"C\"]}")]
    [InlineData("{\"moves\":null}")]
    [InlineData("{")]
    [InlineData("null")]
    public async Task RejectsInvalidGameRequests(string json)
    {
        using var body = new StringContent(json, Encoding.UTF8, "application/json");
        using var response = await _client.PostAsync("/api/games", body);

        await AssertProblem(response, HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("{}", "invalid_request")]
    [InlineData("{\"moveIndex\":null}", "invalid_request")]
    [InlineData("{\"moveIndex\":\"abc\"}", "invalid_request")]
    [InlineData("{\"moveIndex\":-1}", "invalid_move_index")]
    [InlineData("{\"moveIndex\":3}", "invalid_move_index")]
    public async Task RejectsInvalidMoveRequests(string json, string code)
    {
        var commitment = await CreateGame();

        using var body = new StringContent(json, Encoding.UTF8, "application/json");
        using var response = await _client.PostAsync(MovePath(commitment), body);

        await AssertProblem(response, HttpStatusCode.BadRequest, code);
        Assert.Equal(RoundStatus.Pending, Assert.Single(FindGame(commitment.GameId).Rounds).Status);
    }

    [Fact]
    public async Task RejectsPrematureRoundsAndUnknownIds()
    {
        var commitment = await CreateGame();

        using var pending = await _client.PostAsync($"/api/games/{commitment.GameId}/rounds", null);
        await AssertProblem(pending, HttpStatusCode.Conflict, "previous_round_pending");

        using var unknownGame = await _client.PostAsync($"/api/games/{Guid.NewGuid()}/rounds", null);
        await AssertProblem(unknownGame, HttpStatusCode.NotFound, "game_not_found");

        using var unknownRound = await _client.PostAsJsonAsync(
            $"/api/games/{commitment.GameId}/rounds/{Guid.NewGuid()}/move", new MakeMoveRequest(0));
        await AssertProblem(unknownRound, HttpStatusCode.NotFound, "round_not_found");
    }

    [Fact]
    public async Task CompletesGameAndReturnsHistoricalResponseThroughHttp()
    {
        var commitment = await CreateGame();
        var originalCommitment = commitment;
        var game = FindGame(commitment.GameId);
        MakeMoveResponse? original = null;
        int originalMove = -1;

        for (int roundNumber = 1; roundNumber <= 3; roundNumber++)
        {
            int moveIndex = (game.Rounds[^1].ComputerIndex + 1) % 3;
            using var move = await _client.PostAsJsonAsync(MovePath(commitment), new MakeMoveRequest(moveIndex));
            Assert.Equal(HttpStatusCode.OK, move.StatusCode);
            var result = Assert.IsType<MakeMoveResponse>(await move.Content.ReadFromJsonAsync<MakeMoveResponse>());
            Assert.Equal(roundNumber, result.PlayerScore);
            Assert.Equal(0, result.ComputerScore);
            Assert.Equal(roundNumber == 3 ? "Completed" : "InProgress", result.GameStatus);
            Assert.Equal(roundNumber == 3 ? "Win" : null, result.GameResult);

            if (roundNumber == 1)
            {
                original = result;
                originalMove = moveIndex;
            }

            using var next = await _client.PostAsync($"/api/games/{commitment.GameId}/rounds", null);
            if (roundNumber == 3)
            {
                await AssertProblem(next, HttpStatusCode.Conflict, "game_already_completed");
            }
            else
            {
                Assert.Equal(HttpStatusCode.Created, next.StatusCode);
                commitment = Assert.IsType<RoundCommitmentResponse>(
                    await next.Content.ReadFromJsonAsync<RoundCommitmentResponse>());
            }
        }

        using var replay = await _client.PostAsJsonAsync(MovePath(originalCommitment), new MakeMoveRequest(originalMove));
        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        Assert.Equal(original, await replay.Content.ReadFromJsonAsync<MakeMoveResponse>());
    }

    [Fact]
    public async Task ParallelRequestsForDifferentMovesReturnOneSuccessAndOneConflict()
    {
        var commitment = await CreateGame();
        string path = MovePath(commitment);

        var results = await Task.WhenAll(
            _client.PostAsJsonAsync(path, new MakeMoveRequest(0)),
            _client.PostAsJsonAsync(path, new MakeMoveRequest(1)));

        using var success = Assert.Single(results, item => item.StatusCode == HttpStatusCode.OK);
        using var conflict = Assert.Single(results, item => item.StatusCode == HttpStatusCode.Conflict);
        await AssertProblem(conflict, HttpStatusCode.Conflict, "round_already_completed");

        var completed = Assert.IsType<MakeMoveResponse>(await success.Content.ReadFromJsonAsync<MakeMoveResponse>());
        int playerIndex = FindGame(commitment.GameId).Rounds[0].PlayerIndex!.Value;
        using var retry = await _client.PostAsJsonAsync(path, new MakeMoveRequest(playerIndex));

        Assert.Equal(HttpStatusCode.OK, retry.StatusCode);
        Assert.Equal(completed, await retry.Content.ReadFromJsonAsync<MakeMoveResponse>());
    }

    private async Task<RoundCommitmentResponse> CreateGame()
    {
        using var response = await _client.PostAsJsonAsync("/api/games", new { });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return Assert.IsType<RoundCommitmentResponse>(await response.Content.ReadFromJsonAsync<RoundCommitmentResponse>());
    }

    private Game FindGame(Guid gameId) => Assert.IsType<Game>(_cache.Get($"game:{gameId}"));

    private static string MovePath(RoundCommitmentResponse commitment) =>
        $"/api/games/{commitment.GameId}/rounds/{commitment.RoundId}/move";

    private static async Task AssertProblem(HttpResponseMessage response, HttpStatusCode status, string? code = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal((int)status, json.RootElement.GetProperty("status").GetInt32());
        string? actualCode = json.RootElement.GetProperty("code").GetString();
        Assert.False(string.IsNullOrWhiteSpace(actualCode));

        if (code is not null)
            Assert.Equal(code, actualCode);
    }

    public void Dispose() => _client.Dispose();
}
