using Microsoft.AspNetCore.Mvc;
using RockPaperScissors.Api.DTOs.Requests;
using RockPaperScissors.Api.DTOs.Responses;

namespace RockPaperScissors.Api.Controllers;

[ApiController]
[Route("api/games")]
public class GameController : ControllerBase
{
    [HttpPost]
    public ActionResult<RoundCommitmentResponse> CreateGame(
        CreateGameRequest request)
    {
        return Ok();
    }

    [HttpPost("{gameId:guid}/rounds/{roundId:guid}/move")]
    public ActionResult<MakeMoveResponse> MakeMove(
        Guid gameId,
        Guid roundId,
        MakeMoveRequest request)
    {
        return Ok();
    }

    [HttpPost("{gameId:guid}/rounds")]
    public ActionResult<RoundCommitmentResponse> StartNextRound(
        Guid gameId)
    {
        return Ok();
    }
}