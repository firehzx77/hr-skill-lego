@echo off
setlocal
pushd "%~dp0" || exit /b 1
where.exe py >nul 2>&1
if errorlevel 1 (
  python -X utf8 deepseek_server.py --open
) else (
  py -3 -X utf8 deepseek_server.py --open
)
if errorlevel 1 (
  echo Check Python 3, the DeepSeek HTML file and port 8791.
  pause
)
popd
endlocal
