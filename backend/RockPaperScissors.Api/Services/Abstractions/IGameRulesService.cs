using RockPaperScissors.Api.Domain;

namespace RockPaperScissors.Api.Services.Abstractions;

public interface IGameRulesService
{
    GameResult DetermineResult(int playerIndex, int computerIndex, int count);
}
