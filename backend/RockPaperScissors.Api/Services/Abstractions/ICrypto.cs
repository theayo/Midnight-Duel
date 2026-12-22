namespace RockPaperScissors.Api.Services.Abstractions;

public interface ICrypto
{
    string GenerateHmac(string message, byte[] key);
    byte[] GenerateSecretKey();
}
