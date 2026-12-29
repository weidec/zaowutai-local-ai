@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Zaowutai - local AI
pushd "%~dp0" || exit /b 1
set "APP_URL=http://127.0.0.1:19387/"
set "APP_TEST=0"
if /I "%~1"=="--test" set "APP_TEST=1"
if not exist "engine\llama-server.exe" goto incomplete
if not exist "engine\Qwen3-0.6B-Q8_0.gguf" goto incomplete
if not exist "site\index.html" goto incomplete
if not exist "site\kit.js" goto incomplete

echo Zaowutai  /  Local AI Studio
echo %APP_URL%
echo Close this window to stop the local server.
echo.
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "APP_READY=$wc=New-Object Net.WebClient;$wc.Proxy=$null;$wc.Encoding=[Text.Encoding]::UTF8;$root=$env:APP_URL;$title=([string][char]60)+'title'+[char]62+[char]0x9020+[char]0x7269+[char]0x53f0;$exe=(Resolve-Path -LiteralPath 'engine\llama-server.exe').Path;function Test-Engine {return [bool](Get-Process -Name llama-server -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })};function Test-Studio {try {return ((Test-Engine) -and $wc.DownloadString($root+'kit.js').Length -gt 0 -and $wc.DownloadString($root).Contains($title))} catch {return $false}};"
"%PS%" -NoLogo -NoProfile -NonInteractive -Command "%APP_READY% $listeners=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners();if(-not ($listeners | Where-Object { $_.Port -eq 19387 -and $_.Address.ToString() -in '127.0.0.1','0.0.0.0' })){exit 0};if(-not (Test-Engine)){exit 2};for($i=0;$i -lt 30;$i++){if(Test-Studio){exit 3};Start-Sleep -Milliseconds 500};exit 2"
if errorlevel 4 goto failed
if errorlevel 3 goto already
if errorlevel 2 goto busy
if errorlevel 1 goto failed
echo Loading the offline model. Please wait...
if "%APP_TEST%"=="0" start "" /b "%PS%" -NoLogo -NoProfile -NonInteractive -Command "%APP_READY% for($i=0;$i -lt 600;$i++){Start-Sleep -Seconds 1;if(Test-Studio){Start-Process $root;exit 0};if($i -ge 10 -and -not (Test-Engine)){exit 2}}"
"engine\llama-server.exe" -m engine/Qwen3-0.6B-Q8_0.gguf --alias qwen-local --host 127.0.0.1 --port 19387 --path site -t 4 -tb 4 -c 4096 -np 1 -b 256 -ub 128 --cache-ram 0 --no-cache-idle-slots --no-warmup --poll 0 --no-slots --reasoning off --no-webui-mcp-proxy --cors-origins localhost --offline --no-agent --verbosity 2
if errorlevel 1 goto failed
goto done

:already
echo This copy of Zaowutai is already running.
if "%APP_TEST%"=="0" start "" "%APP_URL%"
goto done

:busy
echo Port 19387 is busy. Close the other service or wait for startup, then retry.
goto failed

:incomplete
echo Missing model, engine, or site. Keep this launcher next to the engine and site folders.
:failed
echo The local AI service did not start.
if "%APP_TEST%"=="0" pause
popd
exit /b 1

:done
popd
exit /b 0
