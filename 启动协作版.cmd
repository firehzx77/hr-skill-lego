@echo off
setlocal
pushd "%~dp0"
python -X utf8 server.py --open
if errorlevel 1 (
  echo Check Python and port 8787. See the collaboration guide.
  pause
)
popd
endlocal
