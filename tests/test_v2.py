"""Browser acceptance tests. All runtime data lives in a temporary directory."""
import io, sys, zipfile, json, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from server import make_server
from docx import Document
from pptx import Presentation
from openpyxl import load_workbook

def suite(browser,tmp,deepseek=False):
 p=browser.new_page(offline=True,viewport=dict(width=1440,height=920))
 p.set_default_timeout(5000)
 errors=[]
 p.on('pageerror',lambda x:errors.append(str(x)))
 p.on('request',lambda x:errors.append(x.url) if x.url.startswith('http') else None)
 p.on('dialog',lambda d:d.accept())
 app='技能乐高_V2.1_DeepSeek.html' if deepseek else '技能乐高_V2.0.html'
 p.goto((ROOT/'dist'/app).as_uri())
 e=p.evaluate
 assert not errors,errors
 print('Initial',e('[T.length,H,R,valid(S)]'))
 assert e('valid(S)')
 assert e('[0,20,40,60,80].map(v=>{setP(v);return fmt(R)})')==['0.00','10.48','14.44','15.96','17.18']
 assert e("setP(40);T[30].m")==1
 assert e("setP(0);assign(0,'bp01');setP(40);T[0].y")==0
 assert e("S.loss=true;render();fmt(R)")=='12.64'
 assert e("setP(0);T[0].a=='bp01'&&T[0].y===.4")
 assert e("resetDemo();go(4);!svg().includes('NaN')")
 overflow=[]
 for width in [1440,1024,768,390]:
  p.set_viewport_size(dict(width=width,height=900))
  for i in [4,5,6,7,8,9,10,11,12,13,14,0,1,2,3]:
   dim=e(f"go({i});[document.documentElement.scrollWidth,document.querySelector('#view').innerText.length]")
   if dim[0]>width:overflow.append((width,i,dim[0]))
   assert dim[1]>5,(width,i,errors)
   if not deepseek and width==1440 and i in [4,5,1,13]:p.screenshot(path=str(ROOT/'tests'/f'v2-{i}.png'))
 print('overflow',overflow,errors)
 p.set_viewport_size(dict(width=1400,height=900))
 def save():
  p.locator('dialog[open] form button.primary').last.click()
  assert not e("$('dialog').open"),e("$('#box').innerText")
  assert e('valid(S)')
 e("go(0);labEdit(0)")
 p.locator('#tw').fill('33')
 save()
 assert e('T[0].w===33')
 p.keyboard.press('Control+z')
 assert e('T[0].w===20')
 e('go(5);JDlab.split()')
 p.fill('#labSecond','测试拆分')
 save()
 assert e('T.length===51')
 e('JDlab.merge()')
 save()
 assert e('T.length===50')
 e('resetDemo();go(13);freezeCase()')
 save()
 e('editParams()')
 p.fill('#adopt','50')
 save()
 assert e("fmt(R)")=='7.22'
 assert e('useCase(0);fmt(R)')=='14.44'
 e('go(8);samplePerson();financeForm()')
 p.fill('#cash','15')
 save()
 e('newPilot(0)')
 p.fill('#pilotOwner','演示导师')
 save()
 e('pilotLog(0)')
 p.fill('#notes','实测标注')
 save()
 assert e('S.pilots[0].logs.length===1')
 e('go(12)')
 assert e('reportData().length===14')
 for kind in ['docx','xlsx','pptx','png']:
  with p.expect_download(timeout=16000) as dl:
   e("reportExport('"+kind+"',true)" if kind!='png' else "png()")
  path=dl.value.path()
  if kind!='png':
   assert zipfile.ZipFile(path).testzip() is None
   if kind=='docx':assert len(Document(path).tables)==14
   if kind=='xlsx':assert len(load_workbook(path.open('rb')).sheetnames)==14
   if kind=='pptx':assert len(Presentation(path).slides)>=14
  print('export',kind,path.stat().st_size)
 e("window.print=()=>{};reportExport('print',true)")
 assert e("document.querySelectorAll('#rpt-paper article').length===14")
 e("dispatchEvent(new Event('afterprint'))")
 snap=e('JSON.stringify(S)')
 def load(name,data):
  e('imports()')
  p.locator('#files').set_input_files(dict(name=name,mimeType='application/octet-stream',buffer=data))
  e('processFiles()')
  assert not e("$('dialog').open"),e("$('#box').innerText")
  assert e('valid(S)')
 for enc in ['gbk','utf8']:
  load('t.csv','岗位,编制,岗位职责\n测试,3,"汇总统计；归档文件；沟通协调"'.encode(enc))
  assert e('T.length==3&&H==3')
 from openpyxl import Workbook
 for word in [True,False]:
  z=io.BytesIO()
  if word:
   doc=Document()
   doc.add_paragraph('岗位名称：演示\n编制：2')
   doc.add_paragraph('汇总报表；沟通协调；统计台账')
  else:
   doc=Workbook()
   doc.active.append(['岗位','编制','部门','岗位职责'])
   doc.active.append(['测试',2,'测试部','汇总报表；沟通协调；统计台账'])
  doc.save(z)
  load('t.docx' if word else 't.xlsx',z.getvalue())
  assert e('T.length===3&&H===2'),e('S.roles')
 load('t.md','岗位名称：专员\n汇总台账；处理表格\n===\n职位：另一岗\n<img src=x onerror=alert(1)>；执行操作'.encode())
 assert e("S.roles.length===2&&!$('img')")
 load('test.lego.json',snap.encode())
 assert e('JSON.stringify(S)')==snap
 p.evaluate("go(4);workshopStart()")
 save()
 assert e('S.roles.length===10&&S.people.length===2&&S.cases.length===3&&valid(S)')
 for i in range(15):
  e(f'go({i})')
 assert e("reportData().every(r=>r.rows.length>0)")
 e('go(12)')
 with p.expect_download() as dl:e('briefPPT()')
 pres=Presentation(dl.value.path())
 assert 6<=len(pres.slides)<=9
 print('Executive brief',len(pres.slides),'slides')
 with p.expect_download() as dl:e("hrisExport()")
 load('hris.json',dl.value.path().read_bytes())
 assert e('H===24&&S.roles[0].salary===24000&&valid(S)')
 e('go(14);newRole()')
 p.fill('#newName','业务主管')
 p.fill('#newJD','清洗台账；数据分析；业务沟通')
 save()
 assert e('S.roles.length===11')
 e("go(2);FutureV.propose()")
 save()
 assert e('S.boards.length===2&&T.some(t=>t.a)')
 e("go(8);peopleImport()")
 p.fill('#personCsv','TestHR,经理,新角色 01,分析:2,面谈')
 save()
 assert e("S.people[0].n==='TestHR'")
 e('go(7);skillEdit(-1)')
 p.fill('#kn','商业分析')
 save()
 assert e("S.lex[0].n==='商业分析'")
 old=browser.new_page(offline=True)
 old.goto((ROOT/'dist/技能乐高_离线版.html').as_uri())
 legacy=old.evaluate("JSON.stringify(S)")
 old.close()
 load('v1.lego.json',legacy.encode())
 assert e("fmt(R)==='14.44'")
 print('Case, HRIS, role design, skills, V1 import PASS')
 assert not errors,errors
 assert not overflow,overflow
 print('V2 offline PASS')
 p.close()
if __name__=='__main__':
 with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
  browser=pw.chromium.launch(channel='chrome',headless=True,timeout=14000)
  try:suite(browser,Path(td),'--deepseek' in sys.argv)
  finally:browser.close()
