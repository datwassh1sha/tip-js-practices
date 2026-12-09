"""Вспомогательные функции для листингов: перенос длинных JSON-строк и сборка разметки."""
import json
from pathlib import Path

REPO = Path(r"C:\МИРЭА\2 семестр\ТИП\tip-js-practices")
WRAP = 104


def wrap_json_line(line, limit=WRAP):
    """Переносит строку с длинным JSON-массивом внутрь объекта: после '[' и после '},'."""
    out, rest, first = [], line, True
    while len(rest) > limit:
        best = -1
        for marker in (",", "[", "{"):
            idx = rest.rfind(marker, 0, limit)
            if idx > best:
                best = idx
        if best <= 0:
            break
        cut = best + 1
        piece = rest[:cut]
        indentation = " " * (len(rest) - len(rest.lstrip()))
        rest = indentation + rest[cut:].lstrip() if not first else rest[cut:]
        out.append(piece)
        first = False
    if rest.strip():
        out.append(rest)
    return out


def H(title):
    return {"H": title}


def HT(text):
    return {"HT": text}


def T(text):
    if not isinstance(text, str):
        raise TypeError("T ожидает строку")
    return {"T": text}


def B(text):
    return {"B": text}


def L(items):
    return {"L": items}


def IMG(path, width=None):
    block = {"IMG": str(path)}
    if width is not None:
        block["W"] = width
    return block


def C(text):
    return {"C": text}


def read(rel):
    return (REPO / rel).read_text(encoding="utf-8")


def lines(rel):
    return read(rel).splitlines()


def dump(blocks, path):
    text = "\n".join(json.dumps(b, ensure_ascii=False) for b in blocks if not _skip(b))
    Path(path).write_text(text, encoding="utf-8")


def _skip(block):
    return "T" in block and not block["T"].strip()


if __name__ == "__main__":
    demo = '{"data":[{"id":1,"title":"Изучить функции","completed":true,"priority":"medium","categoryId":1},{"id":10,"title":"Оформить README","completed":true,"priority":"medium","categoryId":3}],"meta":{"total":2}}'
    for line in wrap_json_line("+++ " + demo):
        print(repr(line))
