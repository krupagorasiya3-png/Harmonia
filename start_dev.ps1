# Start Project Harmonia (Backend + Frontend)
Write-Host "Starting Project Harmonia Backend on http://127.0.0.1:8000 ..."
$backend = Start-Process -FilePath "$PSScriptRoot\backend\.venv\Scripts\uvicorn.exe" -ArgumentList "backend.app.main:app", "--reload", "--port", "8000" -PassThru -WorkingDirectory $PSScriptRoot

Write-Host "Starting Project Harmonia Frontend on http://localhost:5173 ..."
$frontend = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm run dev" -PassThru -WorkingDirectory "$PSScriptRoot\frontend"

Write-Host "Harmonia is running! Press Enter to stop both servers."
Read-Host | Out-Null
Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $frontend.Id -Force -ErrorAction SilentlyContinue
