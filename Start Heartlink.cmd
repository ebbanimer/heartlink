@echo off
setlocal
cd /d "%~dp0"
title Heartlink
set "HEARTLINK_NODE_DIR=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin"
if exist "%HEARTLINK_NODE_DIR%\node.exe" set "PATH=%HEARTLINK_NODE_DIR%;%PATH%"
call npm run build
if errorlevel 1 goto done
call npm run dev:server
:done
pause
