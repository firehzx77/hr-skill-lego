import pypdfium2 as pdf, pathlib
P=pathlib.Path(__file__).resolve().parent
pages=pdf.PdfDocument(P.parent/'dist'/'技能乐高_V2.0_使用手册.pdf')
for i,p in enumerate(pages,1):
 text=p.get_textpage().get_text_range().strip()
 print(i, text.splitlines()[1:2],text[-40:].replace('\r\n',' '), len(text))
 p.render(scale=1).to_pil().save(P/f'pg{i}.png')
