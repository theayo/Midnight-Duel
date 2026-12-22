using RockPaperScissors.Api.DTOs.Responses;

namespace RockPaperScissors.Api.Services.Abstractions;

public interface IGameService
{
    RoundCommitmentResponse CreateGame(IReadOnlyList<string> moves);
    MakeMoveResponse MakeMove(Guid gameId, Guid roundId, int moveIndex);
    RoundCommitmentResponse StartNextRound(Guid gameId);
}
