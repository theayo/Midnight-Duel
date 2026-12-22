using RockPaperScissors.Api.Domain;
using RockPaperScissors.Api.Services;

namespace RockPaperScissors.Tests;

public class GameRulesServiceTests
{
    private readonly GameRulesService _rules = new();

    [Theory]
    [InlineData(0, 0, 3, GameResult.Draw)]
    [InlineData(1, 0, 3, GameResult.Win)]
    [InlineData(0, 1, 3, GameResult.Loss)]
    [InlineData(0, 2, 3, GameResult.Win)]
    [InlineData(2, 0, 3, GameResult.Loss)]
    [InlineData(0, 3, 5, GameResult.Win)]
    [InlineData(0, 2, 5, GameResult.Loss)]
    [InlineData(2, 6, 7, GameResult.Win)]
    [InlineData(3, 6, 7, GameResult.Loss)]
    [InlineData(int.MaxValue - 1, 0, int.MaxValue, GameResult.Loss)]
    public void DeterminesResultUsingCyclicOrder(int player, int computer, int count, GameResult expected)
    {
        Assert.Equal(expected, _rules.DetermineResult(player, computer, count));
    }

    [Theory]
    [InlineData(3)]
    [InlineData(5)]
    [InlineData(7)]
    [InlineData(21)]
    public void EveryMoveHasEqualNumbersOfWinsAndLosses(int count)
    {
        for (int player = 0; player < count; player++)
        {
            var results = Enumerable.Range(0, count)
                .Select(computer => _rules.DetermineResult(player, computer, count))
                .ToArray();

            Assert.Equal((count - 1) / 2, results.Count(result => result == GameResult.Win));
            Assert.Equal((count - 1) / 2, results.Count(result => result == GameResult.Loss));
            Assert.Single(results, result => result == GameResult.Draw);
        }
    }

    [Theory]
    [InlineData(0, 0, -1, "count")]
    [InlineData(0, 0, 1, "count")]
    [InlineData(0, 0, 2, "count")]
    [InlineData(0, 0, 4, "count")]
    [InlineData(-1, 0, 3, "playerIndex")]
    [InlineData(3, 0, 3, "playerIndex")]
    [InlineData(0, -1, 3, "computerIndex")]
    [InlineData(0, 3, 3, "computerIndex")]
    public void RejectsInvalidArguments(int player, int computer, int count, string parameter)
    {
        var exception = Assert.Throws<ArgumentOutOfRangeException>(
            () => _rules.DetermineResult(player, computer, count));

        Assert.Equal(parameter, exception.ParamName);
    }
}
