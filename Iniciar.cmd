@echo off
cd /d "%~dp0"
node server.mjs --abrir
if errorlevel 1 (
 echo Para ejecutar ELEVA.models se necesita Node.js 24 o posterior.
 pause
)
