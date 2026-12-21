@echo off
setlocal
pushd "%~dp0" || exit /b 1
where.exe py >nul 2>&1
if errorlevel 1 (
  python -X utf8 deepseek_server.py --studio --open
) else (
  py -3 -X utf8 deepseek_server.py --studio --open
)
set "status=%errorlevel%"
if not "%status%"=="0" (
  echo Check Python 3, the V2.2 HTML file and port 8792.
  pause
)
popd
exit /b %status%
