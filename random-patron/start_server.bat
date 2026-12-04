@echo off
chcp 65001 > nul
cd /d "%~dp0"
where python >nul 2>nul && (python server.py %* & goto :done)
where py >nul 2>nul && (py -3 server.py %* & goto :done)
echo Python не найден. Установи Python 3 с сайта python.org и отметь галочку "Add Python to PATH".
:done
pause
