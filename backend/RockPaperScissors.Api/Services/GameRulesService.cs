using RockPaperScissors.Api.Domain;
using RockPaperScissors.Api.Services.Abstractions;

namespace RockPaperScissors.Api.Services;

public sealed class GameRulesService : IGameRulesService
{
    public GameResult DetermineResult(int playerIndex, int computerIndex, int count)
    {
        if (count < 3 || count % 2 == 0)
            throw new ArgumentOutOfRangeException(nameof(count), "The number of moves must be odd and at least three.");

        if (playerIndex < 0 || playerIndex >= count)
            throw new ArgumentOutOfRangeException(nameof(playerIndex));

        if (computerIndex < 0 || computerIndex >= count)
            throw new ArgumentOutOfRangeException(nameof(computerIndex));

        int distance = (int)(((long)playerIndex - computerIndex + count) % count);

        if (distance == 0)
            return GameResult.Draw;

        if (distance <= count / 2)
            return GameResult.Win;

        return GameResult.Loss;
    }
}
