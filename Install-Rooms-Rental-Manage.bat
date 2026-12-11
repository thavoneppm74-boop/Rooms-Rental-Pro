@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

set "APP_NAME=Rooms Rental Manage"
set "APP_URL=https://rooms-rental-pro-manage.web.app"
set "ALT_URL=https://rooms-rental-pro-manage.firebaseapp.com"
set "PROJECT_ID=rooms-rental-pro-manage"
set "TARGET_EMAIL=phanine2013@gmail.com"
set "HOSTING_OK=0"
set "FINAL_URL=%APP_URL%"
set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"

echo ============================================================
echo   %APP_NAME% - Auto Installer ^& Desktop/Taskbar Setup
echo   Project: %PROJECT_ID% - %TARGET_EMAIL%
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

echo [1/4] Installing dependencies...
call npm install
if not errorlevel 1 goto deps_ok
echo [WARN] Retrying npm install with --legacy-peer-deps...
call npm install --legacy-peer-deps
if errorlevel 1 (
  echo [ERROR] npm install failed. Check your internet connection and try again.
  pause
  exit /b 1
)
:deps_ok
echo.

echo [2/4] Building web app for production...
call npm run build
if errorlevel 1 (
  echo [ERROR] npm run build failed.
  pause
  exit /b 1
)
echo.

echo [3/4] Checking Firebase Google account: %TARGET_EMAIL%...
call npx --yes firebase-tools login:use %TARGET_EMAIL% >nul 2>&1
if not errorlevel 1 (
  echo Active Firebase account switched to %TARGET_EMAIL%.
  goto firebase_deploy
)

echo Logging out old Firebase CLI account to clear login_hint...
call npx --yes firebase-tools logout >nul 2>&1
echo Browser will open now - please sign in with: %TARGET_EMAIL%
call npx --yes firebase-tools login
if errorlevel 1 (
  echo [WARN] Firebase login cancelled or failed. Continuing with local Desktop app setup...
  goto shortcut_setup
)
call npx --yes firebase-tools login:use %TARGET_EMAIL% >nul 2>&1

:firebase_deploy
echo.
echo [4/4] Deploying to Firebase Hosting: %PROJECT_ID%...
call npx --yes firebase-tools deploy --only hosting --project %PROJECT_ID%
if errorlevel 1 (
  echo.
  echo [WARN] Firebase Hosting deploy did not complete for %PROJECT_ID%.
  echo   - Make sure you signed in with: %TARGET_EMAIL%
  echo   - Enable Hosting API if needed:
  echo     https://console.cloud.google.com/apis/library/firebasehosting.googleapis.com?project=%PROJECT_ID%
  echo.
  echo Falling back to Local App launcher so you can open it immediately...
  set "HOSTING_OK=0"
  goto shortcut_setup
)

set "HOSTING_OK=1"
echo Firebase Hosting deployed cleanly!
for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "$u1='%APP_URL%'; $u2='%ALT_URL%'; try { Invoke-WebRequest -Uri $u1 -UseBasicParsing -TimeoutSec 8 | Out-Null; Write-Output $u1 } catch { try { Invoke-WebRequest -Uri $u2 -UseBasicParsing -TimeoutSec 8 | Out-Null; Write-Output $u2 } catch { Write-Output $u1 } }"`) do set "FINAL_URL=%%U"

:shortcut_setup
echo.
echo Creating Desktop, Start Menu ^& Taskbar Shortcut "%APP_NAME%"...
set "ICON_DIR=%LOCALAPPDATA%\RoomsRentalManage"
if not exist "%ICON_DIR%" mkdir "%ICON_DIR%" >nul 2>&1
if exist "%~dp0public\favicon.ico" copy /Y "%~dp0public\favicon.ico" "%ICON_DIR%\rooms-rental-manage.ico" >nul 2>&1

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$appName = 'Rooms Rental Manage';" ^
  "$hostingOk = '%HOSTING_OK%' -eq '1';" ^
  "$appUrl = '%FINAL_URL%';" ^
  "$projectDir = '%PROJECT_DIR%';" ^
  "$iconDir = '%ICON_DIR%';" ^
  "$ico = Join-Path $iconDir 'rooms-rental-manage.ico';" ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$startMenu = Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs';" ^
  "$taskbarDir = Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar';" ^
  "$edgePaths = @('C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', 'C:\Program Files\Microsoft\Edge\Application\msedge.exe');" ^
  "$chromePaths = @('C:\Program Files\Google\Chrome\Application\chrome.exe', 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe', (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'));" ^
  "$browser = ($edgePaths + $chromePaths) | Where-Object { Test-Path $_ } | Select-Object -First 1;" ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "if ($hostingOk) {" ^
  "  foreach ($dir in @($desktop, $startMenu)) {" ^
  "    if (Test-Path $dir) {" ^
  "      if ($browser) {" ^
  "        $lnk = $ws.CreateShortcut((Join-Path $dir ($appName + '.lnk')));" ^
  "        $lnk.TargetPath = $browser;" ^
  "        $lnk.Arguments = '--app=' + $appUrl;" ^
  "        $lnk.Description = $appName;" ^
  "        if (Test-Path $ico) { $lnk.IconLocation = $ico + ',0'; }" ^
  "        $lnk.Save();" ^
  "      } else {" ^
  "        $urlFile = Join-Path $dir ($appName + '.url');" ^
  "        $lines = @('[InternetShortcut]', ('URL=' + $appUrl));" ^
  "        if (Test-Path $ico) { $lines += ('IconFile=' + $ico); $lines += 'IconIndex=0'; }" ^
  "        Set-Content -Path $urlFile -Value $lines -Encoding UTF8;" ^
  "      }" ^
  "    }" ^
  "  }" ^
  "} else {" ^
  "  $vbsPath = Join-Path $iconDir 'Launch-Rooms-Rental-Manage.vbs';" ^
  "  $openCmd = if ($browser) { '""""' + $browser + '"""" --app=http://localhost:4173' } else { 'cmd /c start http://localhost:4173' };" ^
  "  $vbsLines = @(" ^
  "    'Set sh = CreateObject(""WScript.Shell"")'," ^
  "    ('sh.CurrentDirectory = ""' + $projectDir + '""')," ^
  "    'portBusy = sh.Run(""cmd /c netstat -ano | findstr :4173 >nul"", 0, True)'," ^
  "    'If portBusy <> 0 Then'," ^
  "    '  sh.Run ""cmd /c npm run preview -- --port 4173 --host 127.0.0.1"", 0, False'," ^
  "    '  WScript.Sleep 1800'," ^
  "    'End If'," ^
  "    ('sh.Run ""' + $openCmd + '"", 1, False')" ^
  "  );" ^
  "  Set-Content -Path $vbsPath -Value $vbsLines -Encoding ASCII;" ^
  "  foreach ($dir in @($desktop, $startMenu)) {" ^
  "    if (Test-Path $dir) {" ^
  "      $lnk = $ws.CreateShortcut((Join-Path $dir ($appName + '.lnk')));" ^
  "      $lnk.TargetPath = 'wscript.exe';" ^
  "      $lnk.Arguments = '""' + $vbsPath + '""';" ^
  "      $lnk.WorkingDirectory = $projectDir;" ^
  "      $lnk.Description = $appName;" ^
  "      if (Test-Path $ico) { $lnk.IconLocation = $ico + ',0'; }" ^
  "      $lnk.Save();" ^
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

if "%HOSTING_OK%"=="1" (
  echo Opening %FINAL_URL% in your browser...
  start "" "%FINAL_URL%"
) else (
  echo Starting local app server and opening http://localhost:4173 ...
  wscript.exe "%ICON_DIR%\Launch-Rooms-Rental-Manage.vbs"
)

echo.
echo ============================================================
if "%HOSTING_OK%"=="1" (
  echo   Complete. Shortcut "%APP_NAME%" points to:
  echo   %FINAL_URL%
  echo   Backup URL: %ALT_URL%
) else (
  echo   Complete. Shortcut "%APP_NAME%" runs locally at http://localhost:4173
)
echo   Right-click the Desktop icon and select "Pin to taskbar".
echo ============================================================
pause
