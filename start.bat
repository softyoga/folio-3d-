@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "node_modules" (
  echo Установка зависимостей...
  call npm install
)
if exist "pgdata\PG_VERSION" (
  "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "%~dp0pgdata" status >nul 2>&1
  if errorlevel 1 (
    echo Запуск локального PostgreSQL 18 ^(127.0.0.1:5433^)...
    "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "%~dp0pgdata" -l "%~dp0pg.log" -w start
  )
)
echo Проверка схемы и данных PostgreSQL...
call npm run db:init
if errorlevel 1 (
  echo.
  echo Не удалось подключиться к PostgreSQL. Проверьте .env и нажмите любую клавишу.
  pause
  exit /b 1
)
echo Запуск сервера Фолио на http://localhost:3000 ...
start "" "http://localhost:3000"
node server/index.js
pause
