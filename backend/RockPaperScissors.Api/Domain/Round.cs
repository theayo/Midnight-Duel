namespace RockPaperScissors.Api.Domain;

public sealed class Round
{
    public Guid Id { get; } = Guid.NewGuid();
    public int? PlayerIndex { get; private set; }
    public int ComputerIndex { get; }
    public RoundStatus Status { get; private set; } = RoundStatus.Pending;
    public GameResult? Result { get; private set; }
    public string Hmac { get; }
    public byte[] SecretKey { get; }

    internal Round(int computerIndex, string hmac, byte[] secretKey)
    {
        ComputerIndex = computerIndex;
        Hmac = hmac;
        SecretKey = secretKey;
    }

    internal void Complete(int playerIndex, GameResult result)
    {
        PlayerIndex = playerIndex;
        Result = result;
        Status = RoundStatus.Completed;
    }
}
