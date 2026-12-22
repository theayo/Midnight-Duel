namespace RockPaperScissors.Api.DTOs.Requests;

public record CreateGameRequest(
    IReadOnlyList<string> Moves
);
