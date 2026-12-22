namespace RockPaperScissors.Api.Domain;
public class Round
{
    int Id { get; set; }
    int PlayerIndex { get; set; }
    int ComputerIndex { get; set; }
    int Winner { get; set; }
    int Stage { get; set; }
    int ChoiseOptions { get; set; }
    int Hmac { get; set; }
    int SecretKey { get; set; }
}
