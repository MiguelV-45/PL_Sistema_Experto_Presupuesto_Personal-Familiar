@echo off
chcp 65001 >nul
title Sistema Experto - Presupuesto
cd /d "%~dp0"

echo ========================================================
echo   INICIANDO SISTEMA EXPERTO: PRESUPUESTO
echo ========================================================
echo.

:: 1. Verificar que existan los archivos clave
if not exist "Backend\cerebro.py" (
    echo [ERROR] No se encontro Backend\cerebro.py en %cd%
    pause
    exit /b
)

:: 2. Detectar automaticamente si Windows usa 'py' o 'python'
where py >nul 2>nul
if %errorlevel%==0 (
    set PYTHON_CMD=py
) else (
    where python >nul 2>nul
    if %errorlevel%==0 (
        set PYTHON_CMD=python
    ) else (
        echo [ERROR] No se encontro Python instalado en esta computadora.
        pause
        exit /b
    )
)

:: 3. Instalar dependencias si faltan
%PYTHON_CMD% -c "import fastapi, uvicorn" >nul 2>nul
if not %errorlevel%==0 (
    echo [INFO] Instalando FastAPI y Uvicorn en Python...
    %PYTHON_CMD% -m pip install fastapi uvicorn pydantic
)

:: 4. Encender Backend y Frontend
echo [1/3] Encendiendo motor de inferencia Python (FastAPI)...
start "Backend - Motor Python" /min cmd /k "cd /d "%~dp0Backend" && %PYTHON_CMD% -m uvicorn cerebro:app --reload"

echo [2/3] Encendiendo interfaz web React (Vite)...
if exist "vite.config.js" (
    start "Frontend - Interfaz React" /min cmd /k "cd /d "%~dp0" && npx vite"
) else (
    start "Frontend - Interfaz React" /min cmd /k "cd /d "%~dp0Frontend" && npx vite"
)

:: 5. Esperar 3 segundos y abrir el navegador
echo [3/3] Abriendo la pagina en tu navegador...
timeout /t 3 /nobreak >nul
start http://localhost:5173

echo.
echo ========================================================
echo   SISTEMA LISTO EN: http://localhost:5173
echo   (No cierres las dos ventanas minimizadas de la barra)
echo ========================================================
timeout /t 4 >nul