FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY RockPaperScissors.Api/RockPaperScissors.Api.csproj RockPaperScissors.Api/
RUN dotnet restore RockPaperScissors.Api/RockPaperScissors.Api.csproj

COPY RockPaperScissors.Api/ RockPaperScissors.Api/
RUN dotnet publish RockPaperScissors.Api/RockPaperScissors.Api.csproj -c Release --no-restore -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "RockPaperScissors.Api.dll"]
