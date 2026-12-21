@echo off
setlocal
node "%~dp0scripts\desktop.mjs" build %*
set "result=%errorlevel%"
if "%~1"=="" pause
exit /b %result%
