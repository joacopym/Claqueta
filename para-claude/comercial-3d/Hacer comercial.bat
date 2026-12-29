@echo off
setlocal
chcp 65001 >nul
title Claqueta - comercial 3D

if "%~1"=="" (
  echo Arrastra tu archivo comercial.json encima de este archivo.
  echo.
  pause
  exit /b 1
)

set "APP=%CLAQUETA_EXE%"
if not defined APP if exist "%LOCALAPPDATA%\Programs\claqueta\Claqueta.exe" set "APP=%LOCALAPPDATA%\Programs\claqueta\Claqueta.exe"
if not defined APP if exist "%ProgramFiles%\Claqueta\Claqueta.exe" set "APP=%ProgramFiles%\Claqueta\Claqueta.exe"
if not defined APP (
  echo No encuentro Claqueta. Instala primero "Claqueta Setup 0.3.0.exe" sin cambiar la carpeta que propone.
  echo.
  pause
  exit /b 1
)

set "MODO=%~2"
if defined MODO goto listo
echo Que quieres hacer con "%~nx1"?
echo.
echo   1. Fotos de prueba   (rapido: para mostrarle a Claude como va)
echo   2. Borrador          (video chico con sonido)
echo   3. Video final       (1080p, demora bastante)
echo.
choice /c 123 /n /m "Aprieta 1, 2 o 3: "
if errorlevel 3 (set "MODO=final") else if errorlevel 2 (set "MODO=borrador") else (set "MODO=fotos")
:listo
echo.
set ELECTRON_RUN_AS_NODE=1
"%APP%" "%~dp0motor\servidor.js" "%~1" %MODO%
set "RES=%ERRORLEVEL%"
echo.
if "%RES%"=="0" (echo LISTO.) else (echo HUBO UN ERROR. Sube al chat salida\resultado.txt)
echo.
pause
exit /b %RES%
