using System.Text.Json.Serialization;
using RockPaperScissors.Api.Domain;

namespace RockPaperScissors.Api.DTOs.Requests;

public record CreateGameRequest(
    IReadOnlyList<string> Moves
)
{
    [JsonConstructor]
    public CreateGameRequest() : this(GameSettings.DefaultMoves)
    {
    }
}
