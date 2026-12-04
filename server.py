"""Локальный сервер для сайта Random Patron.

Запуск:   python server.py
Параметры:
  --port 8080   выбрать порт (по умолчанию 8000; если занят — берётся следующий свободный)
  --lan         открыть сайт для других устройств в домашней сети (например, для телефона)
  --no-open     не открывать браузер автоматически

Сервер использует только стандартную библиотеку Python 3.8+.
"""
from __future__ import annotations

import argparse
import mimetypes
import socket
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE_FOLDER = Path(__file__).resolve().parent

# На некоторых системах (особенно на Windows) типы файлов определяются неточно.
for ext, kind in {
    ".webp": "image/webp",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".json": "application/json",
}.items():
    mimetypes.add_type(kind, ext)


class SiteHandler(SimpleHTTPRequestHandler):
    """Отдаёт файлы сайта без кэша, чтобы правки были видны сразу после F5."""

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, format: str, *args) -> None:  # noqa: A002 - имя задано стандартной библиотекой
        # Тихий режим: в окне показываем только ошибки (404, 500 и т. п.).
        if len(args) >= 2 and str(args[1])[:1] in "45":
            super().log_message(format, *args)


def lan_address() -> str | None:
    """Адрес компьютера в домашней сети (нужен только для режима --lan)."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(("10.255.255.255", 1))
            return probe.getsockname()[0]
    except OSError:
        return None


def make_server(host: str, port: int, attempts: int = 20) -> ThreadingHTTPServer:
    handler = partial(SiteHandler, directory=str(SITE_FOLDER))
    for candidate in range(port, port + attempts):
        try:
            return ThreadingHTTPServer((host, candidate), handler)
        except OSError:
            print(f"Порт {candidate} занят, пробую следующий…")
    raise SystemExit(f"Не удалось найти свободный порт в диапазоне {port}–{port + attempts - 1}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Локальный сервер сайта Random Patron")
    parser.add_argument("--port", type=int, default=8000, help="порт (по умолчанию 8000)")
    parser.add_argument("--lan", action="store_true", help="доступ с других устройств в сети")
    parser.add_argument("--no-open", action="store_true", help="не открывать браузер")
    args = parser.parse_args()

    for stream in (sys.stdout, sys.stderr):  # чтобы русский текст не ломался в консоли Windows
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, OSError):
            pass

    if not (SITE_FOLDER / "index.html").exists():
        raise SystemExit("Рядом с server.py не найден index.html — запусти сервер из папки сайта.")

    host = "0.0.0.0" if args.lan else "127.0.0.1"
    server = make_server(host, args.port)
    port = server.server_address[1]
    url = f"http://127.0.0.1:{port}"

    print(f"Random Patron запущен: {url}")
    if args.lan:
        address = lan_address()
        if address:
            print(f"С телефона в той же сети Wi-Fi: http://{address}:{port}")
    print("Чтобы остановить сервер, нажми Ctrl + C.")

    if not args.no_open:
        threading.Timer(0.6, webbrowser.open, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
