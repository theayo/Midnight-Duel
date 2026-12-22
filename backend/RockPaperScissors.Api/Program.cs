using Microsoft.AspNetCore.Mvc;
using RockPaperScissors.Api.Services;
using RockPaperScissors.Api.Services.Abstractions;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers().ConfigureApiBehaviorOptions(options =>
{
    var defaultFactory = options.InvalidModelStateResponseFactory;
    options.InvalidModelStateResponseFactory = context =>
    {
        IActionResult result = defaultFactory(context);
        if (result is ObjectResult { Value: ProblemDetails problem })
            problem.Extensions["code"] = "invalid_request";

        return result;
    };
});
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<IGameRulesService, GameRulesService>();
builder.Services.AddSingleton<ICrypto, CryptoService>();
builder.Services.AddSingleton<IGameService, GameService>();
builder.Services.AddOpenApi();

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddCors(options =>
    {
        options.AddDefaultPolicy(policy => policy
            .WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod());
    });
}

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseCors();
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Rock Paper Scissors API v1");
    });
}

app.MapControllers();

app.Run();

public partial class Program { }
