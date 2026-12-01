@echo off
setlocal
cd /d "%~dp0"
if not exist ".env" (
 echo Para conectar esta copia, elige el archivo .env de tu carpeta anterior de ELEVA.
 powershell.exe -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $p=New-Object System.Windows.Forms.OpenFileDialog; $p.Title='Selecciona el .env anterior de ELEVA'; $p.Filter='Configuracion de ELEVA (.env)|.env|Todos los archivos (*.*)|*.*'; if($p.ShowDialog() -ne 'OK'){exit 1}; $v=[IO.File]::ReadAllText($p.FileName); if($v -notmatch '(?m)^SUPABASE_URL=\S+' -or $v -notmatch '(?m)^SUPABASE_PUBLISHABLE_KEY=\S+'){Write-Host 'El archivo no contiene la configuracion de ELEVA.'; exit 1}; [IO.File]::Copy($p.FileName,(Join-Path (Get-Location) '.env'),$false)"
 if errorlevel 1 goto sinconexion
)
if not exist "node_modules\@supabase\supabase-js\dist\umd\supabase.js" (
 call npm.cmd install
 if errorlevel 1 goto fallo
)
node --env-file=.env server.mjs --abrir
if errorlevel 1 goto fallo
exit /b 0
:sinconexion
choice /m "Abrir solo la vista previa sin cuentas"
if errorlevel 2 exit /b 1
node server.mjs --abrir
if not errorlevel 1 exit /b 0
:fallo
pause
exit /b 1
