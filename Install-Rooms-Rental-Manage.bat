@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

set "APP_NAME=Rooms Rental Manage"
set "APP_URL=https://rooms-rental-pro-manage.web.app"
set "PROJECT_ID=rooms-rental-pro-manage"

echo ============================================================
echo   %APP_NAME% - Auto Installer ^& Desktop/Taskbar Setup
echo   URL: %APP_URL%
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed on this computer.
  echo Please install Node.js LTS from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found in PATH.
  echo Please reinstall Node.js LTS from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)

echo [1/4] Installing dependencies (npm install)...
call npm install
if errorlevel 1 (
  echo [ERROR] npm install failed. Check your internet connection and try again.
  pause
  exit /b 1
)
echo.

echo [2/4] Building web app for production (npm run build)...
call npm run build
if errorlevel 1 (
  echo [ERROR] npm run build failed.
  pause
  exit /b 1
)
echo.

echo [3/4] Logging into Firebase (Browser will open - please sign in with Google)...
call npx --yes firebase-tools login
if errorlevel 1 (
  echo [ERROR] Firebase login failed or was cancelled.
  pause
  exit /b 1
)
echo.

echo [4/4] Deploying to Firebase Hosting (%PROJECT_ID%)...
call npx --yes firebase-tools deploy --only hosting --project %PROJECT_ID%
if errorlevel 1 (
  echo [ERROR] Firebase Hosting deploy failed.
  echo Please verify your Google account has Firebase Editor/Owner permission on %PROJECT_ID%.
  pause
  exit /b 1
)
echo.

echo Creating Desktop, Start Menu ^& Taskbar Shortcut "%APP_NAME%"...
set "ICON_DIR=%LOCALAPPDATA%\RoomsRentalManage"
if not exist "%ICON_DIR%" mkdir "%ICON_DIR%" >nul 2>&1
if exist "%~dp0public\favicon.ico" copy /Y "%~dp0public\favicon.ico" "%ICON_DIR%\rooms-rental-manage.ico" >nul 2>&1

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$appName = 'Rooms Rental Manage';" ^
  "$appUrl = '%APP_URL%';" ^
  "$ico = '%ICON_DIR%\rooms-rental-manage.ico';" ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$startMenu = Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs';" ^
  "$taskbarDir = Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar';" ^
  "$edgePaths = @('C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', 'C:\Program Files\Microsoft\Edge\Application\msedge.exe');" ^
  "$chromePaths = @('C:\Program Files\Google\Chrome\Application\chrome.exe', 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe', (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'));" ^
  "$browser = ($edgePaths + $chromePaths) | Where-Object { Test-Path $_ } | Select-Object -First 1;" ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "foreach ($dir in @($desktop, $startMenu)) {" ^
  "  if (Test-Path $dir) {" ^
  "    if ($browser) {" ^
  "      $lnk = $ws.CreateShortcut((Join-Path $dir ($appName + '.lnk')));" ^
  "      $lnk.TargetPath = $browser;" ^
  "      $lnk.Arguments = '--app=' + $appUrl;" ^
  "      $lnk.Description = $appName;" ^
  "      if (Test-Path $ico) { $lnk.IconLocation = $ico + ',0'; }" ^
  "      $lnk.Save();" ^
  "    } else {" ^
  "      $urlFile = Join-Path $dir ($appName + '.url');" ^
  "      $lines = @('[InternetShortcut]', ('URL=' + $appUrl));" ^
  "      if (Test-Path $ico) { $lines += ('IconFile=' + $ico); $lines += 'IconIndex=0'; }" ^
  "      Set-Content -Path $urlFile -Value $lines -Encoding UTF8;" ^
  "    }" ^
  "  }" ^
  "}" ^
  "$desktopLnk = Join-Path $desktop ($appName + '.lnk');" ^
  "if ((Test-Path $desktopLnk) -and (Test-Path $taskbarDir)) {" ^
  "  try {" ^
  "    $shell = New-Object -ComObject Shell.Application;" ^
  "    $folder = $shell.Namespace($desktop);" ^
  "    $item = $folder.ParseName(($appName + '.lnk'));" ^
  "    $verb = $item.Verbs() | Where-Object { $_.Name -replace '&','' -match 'Pin to taskbar|Taskbar' } | Select-Object -First 1;" ^
  "    if ($verb) { $verb.DoIt(); }" ^
  "  } catch {}" ^
  "}"

echo Opening %APP_URL% in your browser...
start "" "%APP_URL%"

echo.
echo ============================================================
echo   Complete! Shortcut "%APP_NAME%" created on Desktop ^& Start Menu.
echo   Right-click the icon and select "Pin to taskbar" if not pinned,
echo   or click "Install App" inside Chrome/Edge/Safari on mobile & tablet.
echo ============================================================
pause
