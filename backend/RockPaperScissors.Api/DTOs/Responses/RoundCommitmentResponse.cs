namespace RockPaperScissors.Api.DTOs.Responses;

public record RoundCommitmentResponse(
    Guid GameId,
    Guid RoundId,
    int RoundNumber,
    string Hmac
);
