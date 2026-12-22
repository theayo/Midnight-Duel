using System.Security.Cryptography;
using System.Text;
using RockPaperScissors.Api.Services.Abstractions;

namespace RockPaperScissors.Api.Services;

public sealed class CryptoService : ICrypto
{
    public string GenerateHmac(string message, byte[] key)
    {
        byte[] messageBytes = Encoding.UTF8.GetBytes(message);
        byte[] hash = HMACSHA256.HashData(key, messageBytes);
        return Convert.ToHexStringLower(hash);
    }

    public byte[] GenerateSecretKey() => RandomNumberGenerator.GetBytes(32);
}
