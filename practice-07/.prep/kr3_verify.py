"""Проверка собранного отчёта: порядок абзацев, стили листингов, изображения, подсветка."""
import json
from docx import Document
from docx.oxml.ns import qn

OUT = r"C:\МИРЭА\2 семестр\ТИП\tip-js-practices\kr3\КР3 ЭФБО-06-25 ШишовД.А..docx"
doc = Document(OUT)

print("inline images:", len(doc.inline_shapes))
print("paragraphs:", len(doc.paragraphs))

for index, p in enumerate(doc.paragraphs):
    drawings = p._p.findall(".//" + qn("w:drawing"))
    text = p.text.strip()
    if p.style.name == "Heading 1":
        print(f"\n## {text}")
        continue
    if drawings:
        print(f"   [IMAGE] at {index}")
    elif text.startswith("Листинг") and p.style.name.startswith("КР3"):
        print(f"   CAPTION: {text[:70]}")
    elif text.startswith(("Листинг", "Скриншот")):
        print(f"   FIELD: {text[:60]}")

left = sum(
    1
    for p in doc.paragraphs
    for r in p.runs
    if r.font.highlight_color is not None
)
print("\nhighlighted runs left:", left)

styles_used = {}
for p in doc.paragraphs:
    styles_used[p.style.name] = styles_used.get(p.style.name, 0) + 1
print("styles:", json.dumps(styles_used, ensure_ascii=False))

part = doc.part.numbering_part.element
print("numId count:", len(part.findall(qn("w:num"))), "abstract:", len(part.findall(qn("w:abstractNum"))))
