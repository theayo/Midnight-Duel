namespace RockPaperScissors.Api.DTOs.Responses;

public record MakeMoveResponse(
    Guid RoundId,
    string PlayerMove,
    string ComputerMove,
    string Hmac,
    string SecretKey,
    string RoundResult,
    int PlayerScore,
    int ComputerScore,
    string GameStatus,
    string? GameResult
);
