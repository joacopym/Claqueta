@echo off
setlocal
chcp 65001 >nul
title Claqueta - ejecutar guion

if "%~1"=="" (
  echo Arrastra tu archivo guion.json encima de este archivo.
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

echo Ejecutando "%~nx1". No cierres esta ventana ni Claqueta...
echo.
set ELECTRON_RUN_AS_NODE=1
"%APP%" "%~dp0control\claqueta.js" "%~1" %2
set "RES=%ERRORLEVEL%"
echo.
if "%RES%"=="0" (echo LISTO.) else (echo HUBO UN ERROR. Sube al chat el archivo que termina en -resultado.txt)
echo.
pause
exit /b %RES%
