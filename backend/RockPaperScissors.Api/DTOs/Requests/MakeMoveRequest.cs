using System.Text.Json.Serialization;

namespace RockPaperScissors.Api.DTOs.Requests;

public record MakeMoveRequest(
    [property: JsonRequired] int MoveIndex
);
