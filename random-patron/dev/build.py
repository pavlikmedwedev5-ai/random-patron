"""Собирает index.html из исходника dev/index.src.html.

В исходнике иконки записаны короткими макросами, например [[heart]] или [[x:small]],
а спрайт с иконками лежит отдельным файлом. Скрипт разворачивает макросы в
<svg class="i"><use href="#i-..."/></svg> и вставляет спрайт в страницу.

Запуск (из любой папки):  python dev/build.py
Править нужно dev/index.src.html, а не готовый index.html — иначе правки пропадут при сборке.
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "index.src.html"
SPRITE = HERE / "sprite.svg.html"
OUTPUT = HERE.parent / "index.html"


def expand_icon(match: re.Match) -> str:
    name, _, extra = match.group(1).partition(":")
    classes = (" " + extra.replace(":", " ")) if extra else ""
    return f'<svg class="i{classes}" aria-hidden="true"><use href="#i-{name}"/></svg>'


def main() -> None:
    html = SOURCE.read_text(encoding="utf-8").replace("%%SPRITE%%", SPRITE.read_text(encoding="utf-8"))
    html = re.sub(r"\[\[([a-z0-9\-]+(?::[A-Za-z0-9\- ]+)?)\]\]", expand_icon, html)
    leftovers = re.findall(r"\[\[[^\]]*\]\]", html)
    if leftovers:
        sys.exit(f"Остались нераскрытые макросы: {leftovers[:5]}")
    OUTPUT.write_text(html, encoding="utf-8")
    print(f"Готово: {OUTPUT} ({len(html):,} байт)".replace(",", " "))


if __name__ == "__main__":
    main()
