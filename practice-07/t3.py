from docx import Document
d = Document(r"C:\Users\shish\Downloads\КР3 ТИП (3 семестр).docx")
for idx in (0, 10, 14, 39):
    p = d.paragraphs[idx]
    x = p._p.pPr.xml if p._p.pPr is not None else '(no pPr)'
    print('=====', idx, p.style.name)
    print(x.replace('\n',' ')[:900])
n = d.part.numbering_part.element
ids = n.xpath('.//w:num')
print('nums:', [(e.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}numId'), e[0].get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val')) for e in ids][:40])
styles = d.styles.element
for s in styles.xpath('.//w:style[@w:type="paragraph"]'):
    nm = s.xpath('./w:name/@w:val')
    has = s.xpath('./w:pPr/w:numPr/w:numId/@w:val')
    if has: print('style numbered:', nm, has)
