$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dbPath = Join-Path $root "data\db"
New-Item -ItemType Directory -Force -Path $dbPath | Out-Null

Write-Host "Starting MongoDB on 127.0.0.1:27017..."
Start-Process -FilePath "mongod" -ArgumentList "--dbpath", "`"$dbPath`"", "--port", "27017", "--bind_ip", "127.0.0.1" -WindowStyle Minimized

Start-Sleep -Seconds 2

Write-Host "Starting Python AI Service on 127.0.0.1:8001..."
Start-Process -FilePath (Join-Path $root "ai-service\.venv\Scripts\python.exe") -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8001" -WorkingDirectory (Join-Path $root "ai-service") -WindowStyle Minimized

Start-Sleep -Seconds 2

Write-Host "Starting Express Backend on 127.0.0.1:5000..."
Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory (Join-Path $root "backend") -WindowStyle Minimized

Write-Host "Starting React Frontend on http://localhost:5173..."
Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $root "frontend") -WindowStyle Minimized

Write-Host ""
Write-Host "NexaFace is starting up!"
Write-Host "  Frontend : http://localhost:5173"
Write-Host "  Backend  : http://127.0.0.1:5000/api/health"
Write-Host "  AI Engine: http://127.0.0.1:8001/health"
