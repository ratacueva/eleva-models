@echo off
setlocal
cd /d "%~dp0"
echo Actualizar ELEVA en Supabase
if not exist "supabase\.temp\project-ref" (
  call npx.cmd supabase link
  if errorlevel 1 goto fallo
)
call npx.cmd supabase db push --remote --dry-run
if errorlevel 1 goto fallo
call npx.cmd supabase db push --remote
if errorlevel 1 goto fallo
call npx.cmd supabase db query --remote --file "scripts\comprobar-admin.sql"
if errorlevel 1 goto fallo
call npm.cmd install
if errorlevel 1 goto fallo
echo Actualizacion completada. Abre Iniciar.cmd.
pause
exit /b 0
:fallo
echo Revisa el mensaje anterior antes de continuar.
pause
exit /b 1
