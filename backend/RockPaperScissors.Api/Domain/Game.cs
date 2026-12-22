namespace RockPaperScissors.Api.Domain;

public sealed class Game
{
    public const int TargetWins = 3;

    private readonly List<Round> _rounds = [];

    internal object SyncRoot { get; } = new();

    public Guid Id { get; } = Guid.NewGuid();
    public GameSettings Settings { get; }
    public IReadOnlyList<Round> Rounds { get; }
    public GameStatus Status { get; private set; } = GameStatus.InProgress;
    public GameResult? Result { get; private set; }

    public Game(GameSettings settings)
    {
        Settings = settings;
        Rounds = _rounds.AsReadOnly();
    }

    internal void AddRound(Round round) => _rounds.Add(round);

    internal void CompleteRound(Round round, int playerIndex, GameResult result)
    {
        round.Complete(playerIndex, result);

        var (playerScore, computerScore) = GetScoreThrough(round);
        Result = DetermineMatchResult(playerScore, computerScore);
        Status = Result.HasValue ? GameStatus.Completed : GameStatus.InProgress;
    }

    internal (int PlayerScore, int ComputerScore) GetScoreThrough(Round lastRound)
    {
        int playerScore = 0;
        int computerScore = 0;

        foreach (Round round in _rounds)
        {
            if (round.Result == GameResult.Win)
                playerScore++;
            else if (round.Result == GameResult.Loss)
                computerScore++;

            if (ReferenceEquals(round, lastRound))
                break;
        }

        return (playerScore, computerScore);
    }

    internal static GameResult? DetermineMatchResult(int playerScore, int computerScore)
    {
        if (playerScore >= TargetWins)
            return GameResult.Win;

        if (computerScore >= TargetWins)
            return GameResult.Loss;

        return null;
    }
}
