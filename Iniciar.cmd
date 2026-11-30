@echo off
cd /d "%~dp0"
node --env-file-if-exists=.env server.mjs --abrir
if errorlevel 1 pause
