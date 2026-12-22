using RockPaperScissors.Api.Services;

namespace RockPaperScissors.Tests;

public class CryptoServiceTests
{
    private readonly CryptoService _crypto = new();

    [Fact]
    public void GeneratesIndependent256BitKeys()
    {
        byte[] first = _crypto.GenerateSecretKey();
        byte[] second = _crypto.GenerateSecretKey();

        Assert.Equal(32, first.Length);
        Assert.Equal(32, second.Length);
        Assert.False(first.SequenceEqual(second));
    }

    [Fact]
    public void HmacIsDeterministicAndLowercaseHex()
    {
        byte[] key = _crypto.GenerateSecretKey();
        string hmac = _crypto.GenerateHmac("Rock", key);

        Assert.Matches("^[0-9a-f]{64}$", hmac);
        Assert.Equal(hmac, _crypto.GenerateHmac("Rock", key));
        Assert.NotEqual(hmac, _crypto.GenerateHmac("Paper", key));
    }

    [Fact]
    public void MatchesRfc4231TestCaseOne()
    {
        byte[] key = Enumerable.Repeat((byte)0x0b, 20).ToArray();

        Assert.Equal(
            "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
            _crypto.GenerateHmac("Hi There", key));
    }

    [Fact]
    public void EncodesUnicodeMoveNamesAsUtf8()
    {
        byte[] key = Enumerable.Range(0, 32).Select(value => (byte)value).ToArray();

        Assert.Equal(
            "7bb461aabd3cf30c87e5330fc72cc1f46ddd2379c8fef3eb60a3df23f70c45db",
            _crypto.GenerateHmac("Луна 🌙", key));
    }
}
