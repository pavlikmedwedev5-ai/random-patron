from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os

# Папка, в которой лежит этот файл.
SITE_FOLDER = Path(__file__).parent

# Адрес и порт локального сайта.
HOST = "127.0.0.1"
PORT = 8000

# Перейти в папку сайта, чтобы сервер видел index.html и assets.
os.chdir(SITE_FOLDER)

server = ThreadingHTTPServer((HOST, PORT), SimpleHTTPRequestHandler)
print(f"Random Patron запущен: http://{HOST}:{PORT}")
print("Чтобы остановить сервер, нажми Ctrl + C.")

try:
    server.serve_forever()
except KeyboardInterrupt:
    print()
    print("Сервер остановлен.")
finally:
    server.server_close()
