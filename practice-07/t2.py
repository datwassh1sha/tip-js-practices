from docx import Document
content = r'''
{"H":"Листинг 1 — TaskList и фильтрация в App.jsx"}
{"HT":"*"}
{"T":"a.b(\"строка {не поле}\"); x = 1;"}
{"HT":"*"}
{"B":"1-2-3"}
'''
defaults = ["one", "two", "three", "four"]
def apply(style, fields):
    d = Document()
    p = d.add_paragraph(style=style)
    r = p.add_run("RESULT")
    r.font.highlight_color = {"H":6,"HT":7,"T":8,"B":9}[fields[0]]
    return d
for style in ("Caption", "List Number", "List Bullet", "Quote", "Intense Quote", "No Spacing", "Body Text", "List Paragraph"):
    doc = Document()
    p = doc.add_paragraph(style=style)
    p.add_run("x")
    iid = p._p.pPr.numPr.numId.val if p._p.pPr is not None and p._p.pPr.numPr is not None else None
    d2 = Document()
    p2 = d2.add_paragraph(style=style)
    p2.paragraph_format.left_indent = 0
    try:
        iid2 = p2._p.pPr.numPr.numId.val if p2._p.pPr is not None and p2._p.pPr.numPr is not None else None
    except AttributeError:
        iid2 = 'n/a'
    print(style, "numId:", iid, "after indent=0:", iid2)
