Write-Host "Stopping NexaFace local services..."
Get-Process -Name "mongod","node","uvicorn","python" -ErrorAction SilentlyContinue | Where-Object {
    $_.Path -like "*NexaFace*" -or $_.ProcessName -in @("mongod", "node")
} | Stop-Process -Force -ErrorAction SilentlyContinue
Write-Host "Stopped."
