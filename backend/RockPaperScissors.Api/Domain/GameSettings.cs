namespace RockPaperScissors.Api.Domain;

public sealed class GameSettings
{
    public static IReadOnlyList<string> DefaultMoves { get; } =
        Array.AsReadOnly(new[] { "Rock", "Paper", "Scissors" });

    public IReadOnlyList<string> Moves { get; }

    public GameSettings() : this(DefaultMoves)
    {
    }

    public GameSettings(IReadOnlyList<string> moves)
    {
        ArgumentNullException.ThrowIfNull(moves);

        string[] configuredMoves = moves.ToArray();
        if (configuredMoves.Length < 3 || configuredMoves.Length % 2 == 0)
        {
            throw new ArgumentException("The number of moves must be odd and at least three.", nameof(moves));
        }

        if (configuredMoves.Any(string.IsNullOrWhiteSpace))
        {
            throw new ArgumentException("Move names cannot be empty.", nameof(moves));
        }

        if (configuredMoves.Distinct(StringComparer.OrdinalIgnoreCase).Count() != configuredMoves.Length)
        {
            throw new ArgumentException("Move names must be unique, ignoring case.", nameof(moves));
        }

        Moves = Array.AsReadOnly(configuredMoves);
    }
}
