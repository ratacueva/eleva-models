@echo off
cd /d "%~dp0"
if exist ".env" (
 node --env-file=.env server.mjs --abrir
) else (
 echo Vista previa local. Las cuentas requieren configurar Supabase.
 node server.mjs --abrir
)
if errorlevel 1 pause
