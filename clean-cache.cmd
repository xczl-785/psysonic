@echo off
setlocal
node "%~dp0scripts\clean-cache.mjs" %*
set "result=%errorlevel%"
if "%~1"=="" pause
exit /b %result%
