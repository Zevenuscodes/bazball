param(
  [string]$MatchPath = "$PSScriptRoot\services\ingestor\data\local_match.json"
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Start-ServiceWindow {
  param(
    [string]$Name,
    [string]$WorkingDir,
    [string]$Command
  )
  Write-Host "Starting $Name..."
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$WorkingDir'; $Command"
}

Start-ServiceWindow -Name "History" -WorkingDir "$root\services\history" -Command "npm run start"
Start-ServiceWindow -Name "Analytics" -WorkingDir "$root\services\analytics" -Command "npm run start"
Start-ServiceWindow -Name "Prediction" -WorkingDir "$root\services\prediction" -Command "npm run start"
Start-ServiceWindow -Name "Broadcaster" -WorkingDir "$root\services\broadcaster" -Command "npm run start"
Start-ServiceWindow -Name "Ingestor (auto sim)" -WorkingDir "$root\services\ingestor" -Command "`$env:LOCAL_MATCH_PATH='$MatchPath'; `$env:AUTO_SIMULATE='true'; `$env:USE_MOCK='false'; npm run start"
Start-ServiceWindow -Name "Frontend" -WorkingDir "$root\frontend" -Command "npm run dev"

Write-Host "All services started with local auto simulation."
