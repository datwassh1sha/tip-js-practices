"""Заполнение отчёта КР3 по практическим работам 7–9.

Заполняются только поля «Листинг N» и «Скриншот N»; текст задания сохраняется.
Код вставляется абзацами стиля «Листинг отчёта» с подсветкой, скриншоты — как
встроенные изображения внутри соответствующих полей.
"""
import copy
import datetime
import json
import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

REPO = Path(r"C:\МИРЭА\2 семестр\ТИП\tip-js-practices")
SRC = REPO / "kr3" / "КР3 ТИП (3 семестр).docx"
OUT = REPO / "kr3" / "КР3 ЭФБО-06-25 ШишовД.А..docx"

CONTENT_WIDTH_CM = 17.0

# ------------------------------------------------------------------ разметка


def parse_blocks(text):
    """JSON-объекты параметров -> список блоков. Строки вне объектов игнорируются."""
    blocks, depth, start, in_str, esc = [], 0, None, False, False
    for i, ch in enumerate(text):
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "{":
            if depth == 0:
                start = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and start is not None:
                blocks.append(json.loads(text[start:i + 1]))
                start = None
    return blocks


# ------------------------------------------------------------------ стили


def style_id(doc, name):
    for s in doc.styles.element.findall(qn("w:style")):
        if s.get(qn("w:type")) == "paragraph" and s.find(qn("w:name")).get(qn("w:val")) == name:
            return s.get(qn("w:styleId"))
    raise KeyError(name)


def ensure_style(doc, name, base, size_pt, font=None, highlight=None, border=False,
                 before=0, after=0, align=WD_ALIGN_PARAGRAPH.LEFT, line=1.0):
    """Возвращает styleId; создаёт стиль, если его нет."""
    try:
        return style_id(doc, name)
    except KeyError:
        pass
    from docx.enum.style import WD_STYLE_TYPE
    st = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    st.base_style = doc.styles[base]
    st.font.size = Pt(size_pt)
    if font:
        st.font.name = font
        rpr = st.element.get_or_add_rPr()
        rfonts = rpr.find(qn("w:rFonts"))
        if rfonts is None:
            rfonts = OxmlElement("w:rFonts")
            rpr.insert(0, rfonts)
        for attr in ("w:ascii", "w:hAnsi", "w:cs"):
            rfonts.set(qn(attr), font)
    if highlight is not None:
        hl = OxmlElement("w:highlight")
        hl.set(qn("w:val"), highlight)
        st.element.get_or_add_rPr().append(hl)
    pf = st.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.alignment = align
    pf.line_spacing = line
    if border:
        ppr = st.element.get_or_add_pPr()
        bdr = OxmlElement("w:pBdr")
        for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
            edge = OxmlElement(f"w:{side}")
            edge.set(qn("w:val"), "single")
            edge.set(qn("w:sz"), "4")
            edge.set(qn("w:space"), "4")
            edge.set(qn("w:color"), "9AA0A6")
            bdr.append(edge)
        ppr.append(bdr)
    return st.style_id


def add_numbering_definition(doc, bullet=False):
    """Новый независимый список: перенумерованный abstractNum шаблона исходного документа."""
    part = doc.part.numbering_part.element
    ids = [int(n.get(qn("w:numId"))) for n in part.findall(qn("w:num"))]
    abs_ids = [int(a.get(qn("w:abstractNumId"))) for a in part.findall(qn("w:abstractNum"))]
    template = part.findall(qn("w:abstractNum"))[0]  # как правило, decimal
    if bullet:
        for candidate in part.findall(qn("w:abstractNum")):
            fmt = candidate.find(f"{qn('w:lvl')}/{qn('w:numFmt')}")
            if fmt is not None and fmt.get(qn("w:val")) == "bullet":
                template = candidate
                break
    new_num_id, new_abs_id = max(ids) + 1, max(abs_ids) + 1
    clone = copy.deepcopy(template)
    clone.set(qn("w:abstractNumId"), str(new_abs_id))
    for child in list(clone):
        if child.tag in (qn("w:nsid"), qn("w:tmpl")):
            clone.remove(child)
    part.insert(0, clone)
    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(new_num_id))
    ref = OxmlElement("w:abstractNumId")
    ref.set(qn("w:val"), str(new_abs_id))
    num.append(ref)
    part.append(num)
    return new_num_id


def has_numbering(doc):
    try:
        doc.part.numbering_part
        return True
    except Exception:  # noqa: BLE001 - номерная часть может отсутствовать
        return False


# ------------------------------------------------------------------ абзацы


class Cursor:
    """Позиция вставки: новый содержимое помещается перед абзацем-маркером."""

    def __init__(self, doc, marker):
        self.doc = doc
        self.marker = marker._p

    def insert_before(self, paragraph):
        self.marker.addprevious(paragraph._p)

    def new_paragraph(self, style_id=None):
        p = self.doc.add_paragraph()
        if style_id:
            ppr = p._p.get_or_add_pPr()
            ps = OxmlElement("w:pStyle")
            ps.set(qn("w:val"), style_id)
            ppr.insert(0, ps)
        self.marker.addprevious(p._p)
        return p

    def add_image(self, path, width_cm=CONTENT_WIDTH_CM):
        p = self.new_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(4)
        p.add_run().add_picture(str(path), width=Cm(width_cm))
        return p

    def add_text(self, text, style_id, bold_lead=None, prefix_style_id=None):
        """Абзац обычного текста; при bold_lead начало выделяется полужирным."""
        p = self.new_paragraph(style_id)
        if bold_lead:
            lead = p.add_run(bold_lead)
            lead.bold = True
            p.add_run(text)
        else:
            p.add_run(text)
        return p

    def add_numbered(self, style_id, num_id, texts, level=0, indent_cm=0.0):
        for text in texts:
            p = self.new_paragraph(style_id)
            ppr = p._p.get_or_add_pPr()
            numpr = OxmlElement("w:numPr")
            ilvl = OxmlElement("w:ilvl")
            ilvl.set(qn("w:val"), str(level))
            nid = OxmlElement("w:numId")
            nid.set(qn("w:val"), str(num_id))
            numpr.append(ilvl)
            numpr.append(nid)
            ppr.append(numpr)
            if indent_cm:
                p.paragraph_format.left_indent = Cm(indent_cm)
                p.paragraph_format.first_line_indent = Cm(-0.6)
            run = p.add_run(text)
            _render_runs(run, text)


def _render_runs(run, text):
    """Полужирное для составных частей вида **...**."""
    parent = run._r.getparent()
    pos = list(parent).index(run._r)
    parent.remove(run._r)
    from docx.text.run import Run
    parts = re.split(r"(\*\*.+?\*\*)", text)
    for index, part in enumerate(parts):
        if not part:
            continue
        new_run = OxmlElement("w:r")
        parent.insert(pos + index, new_run)
        wrapper = Run(new_run, run._parent)
        bold = part.startswith("**") and part.endswith("**")
        wrapper.text = part[2:-2] if bold else part
        if bold:
            wrapper.bold = True


def style_for(run_like, size_pt):
    """Создаёт rPr с размером и цветом исходного поля."""
    rpr = OxmlElement("w:rPr")
    rfonts = OxmlElement("w:rFonts")
    for attr in ("w:ascii", "w:hAnsi", "w:cs"):
        rfonts.set(qn(attr), "Times New Roman")
    rpr.append(rfonts)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "000000")
    rpr.append(color)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(int(size_pt * 2)))
    rpr.append(sz)
    return rpr


# ------------------------------------------------------------------ наполнение


def fill_field(doc, marker, blocks, styles, cursor_like_text_style, width_cm=CONTENT_WIDTH_CM):
    cursor = Cursor(doc, marker)
    num_id = add_numbering_definition(doc) if has_numbering(doc) else None
    bullet_id = add_numbering_definition(doc, bullet=True) if has_numbering(doc) else None
    for block in blocks:
        _dispatch(doc, cursor, block, styles, width_cm, num_id, bullet_id)


def _dispatch(doc, cursor, block, styles, width_cm, num_id, bullet_id):
    if "H" in block:
        cursor.add_text(block["H"], styles["h"], bold_lead=None)
    elif "HT" in block:
        cursor.add_text(block["HT"], styles["ht"])
    elif "T" in block:
        if block["T"].strip():
            cursor.add_text(block["T"], styles["t"])
    elif "B" in block:
        for item in re.split(r"\s*;\s*", block["B"].strip()):
            if not item:
                continue
            cursor.add_numbered(styles["n"], num_id, [item], indent_cm=0.75)
    elif "L" in block:
        for item in block["L"]:
            cursor.add_numbered(styles["n"], bullet_id, [item], indent_cm=0.75)
    elif "IMG" in block:
        path = Path(block["IMG"])
        if not path.is_absolute():
            path = (REPO / block["IMG"]).resolve()
        if not path.exists():
            raise FileNotFoundError(path)
        cursor.add_image(path, block.get("W", width_cm))
    elif "C" in block:
        cursor.add_text(block["C"], styles["c"])
    else:
        raise ValueError(f"Неизвестный блок: {list(block)}")


# ------------------------------------------------------------------ основной сценарий


def build(parts_dir: Path):
    doc = Document(SRC)

    # 1. Снятие подсветки плейсхолдеров.
    for paragraph in doc.paragraphs:
        for run in paragraph.runs:
            run.font.highlight_color = None

    # 2. Титульная часть.
    date = datetime.date(2026, 12, 2).strftime("%d.%m.%Y")
    replacements = {
        "ФИО: __________________________________________________________": "ФИО: Шишов Даниил Андреевич, группа ЭФБО-06-25, вариант 7",
        "Группа: _________________________": "Группа: ЭФБО-06-25",
        "Дата: _________________________": f"Дата: {date}",
    }
    for paragraph in doc.paragraphs:
        text = paragraph.text.strip()
        if text in replacements:
            for run in paragraph.runs:
                run.text = ""
            paragraph.runs[0].text = replacements[text]

    # 3. Стили.
    h_base = "Heading 2"
    styles = {
        "h": ensure_style(doc, "КР3 Листинг заголовок", "Normal", 11, font="Consolas", highlight="D9D9D9",
                          before=6, after=0),
        "ht": ensure_style(doc, "КР3 Листинг путь", "Normal", 9.5, font="Consolas", highlight="F2F2F2",
                           before=0, after=0),
        "t": ensure_style(doc, "КР3 Листинг код", "Normal", 9, font="Consolas", before=0, after=0, line=1.0),
        "n": ensure_style(doc, "КР3 Обычный текст", "Normal", 12, before=2, after=2, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
                          line=1.15),
        "c": ensure_style(doc, "КР3 Подпись рисунка", "Normal", 9,
                          align=WD_ALIGN_PARAGRAPH.CENTER, before=2, after=6),
        "border": ensure_style(doc, "КР3 Листинг однострочный", "Normal", 9.5, font="Consolas", highlight="F2F2F2",
                               border=True, before=4, after=4),
    }
    doc.styles["КР3 Подпись рисунка"].font.bold = False
    doc.styles["КР3 Подпись рисунка"].font.size = Pt(9)

    # 4. Заполнение полей.
    targets = {
        "Листинг 1.": parts_dir / "listing1.txt",
        "Скриншот 1.": parts_dir / "shot1.txt",
        "Листинг 2.": parts_dir / "listing2.txt",
        "Скриншот 2.": parts_dir / "shot2.txt",
        "Листинг 3.": parts_dir / "listing3.txt",
        "Скриншот 3.": parts_dir / "shot3.txt",
        "Листинг 4.": parts_dir / "listing4.txt",
        "Скриншот 4.": parts_dir / "shot4.txt",
    }
    filled = []
    for paragraph in list(doc.paragraphs):
        text = paragraph.text.strip()
        for prefix, path in targets.items():
            if text.startswith(prefix):
                if not path.exists():
                    raise FileNotFoundError(path)
                blocks = parse_blocks(path.read_text(encoding="utf-8"))
                fill_field(doc, paragraph, blocks, styles, CONTENT_WIDTH_CM)
                filled.append(prefix)
    missing = [k for k in targets if k not in filled]
    if missing:
        raise RuntimeError(f"Не найдены поля: {missing}")

    doc.save(OUT)
    return OUT


if __name__ == "__main__":
    out = build(Path(__file__).resolve().parent)
    print("saved:", out)
