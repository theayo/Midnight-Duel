using Microsoft.AspNetCore.Mvc;
using RockPaperScissors.Api.DTOs.Requests;
using RockPaperScissors.Api.DTOs.Responses;
using RockPaperScissors.Api.Services;
using RockPaperScissors.Api.Services.Abstractions;

namespace RockPaperScissors.Api.Controllers;

[ApiController]
[Route("api/games")]
public class GameController(IGameService gameService) : ControllerBase
{
    [HttpPost]
    public ActionResult<RoundCommitmentResponse> CreateGame(CreateGameRequest request)
    {
        return Execute(() => gameService.CreateGame(request.Moves), StatusCodes.Status201Created);
    }

    [HttpPost("{gameId:guid}/rounds/{roundId:guid}/move")]
    public ActionResult<MakeMoveResponse> MakeMove(Guid gameId, Guid roundId, MakeMoveRequest request)
    {
        return Execute(() => gameService.MakeMove(gameId, roundId, request.MoveIndex), StatusCodes.Status200OK);
    }

    [HttpPost("{gameId:guid}/rounds")]
    public ActionResult<RoundCommitmentResponse> StartNextRound(Guid gameId)
    {
        return Execute(() => gameService.StartNextRound(gameId), StatusCodes.Status201Created);
    }

    private ActionResult<T> Execute<T>(Func<T> operation, int successStatus)
    {
        try
        {
            return StatusCode(successStatus, operation());
        }
        catch (GameServiceException exception)
        {
            return Problem(
                statusCode: exception.StatusCode,
                detail: exception.Message,
                extensions: new Dictionary<string, object?> { ["code"] = exception.Code }
            );
        }
    }
}
