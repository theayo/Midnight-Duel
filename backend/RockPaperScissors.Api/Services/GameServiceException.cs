namespace RockPaperScissors.Api.Services;

public sealed class GameServiceException(int statusCode, string code, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string Code { get; } = code;
}
