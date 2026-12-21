from playwright.sync_api import sync_playwright
from pathlib import Path
import io,zipfile
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(offline=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
 p.goto((Path(__file__).resolve().parents[1]/'dist'/'技能乐高_离线版.html').as_uri())
 e=p.evaluate
 print(errors,e('document.body.innerText.slice(0,160)'))
 assert e('[0,20,40,60,80].map(v=>{setP(v);return fmt(R)})')==['0.00','10.48','14.44','15.96','17.18']
 assert e("setP(40);T[30].m")==1
 assert e("setP(0);assign(0,'bp01');setP(40);T[0].y")==0
 assert e("S.loss=true;render();fmt(R)")=='12.64'
 assert e("setP(0);T[0].a=='bp01'&&T[0].y==.4")
 e('setP(40)')
 for w in [1440,1024,768,390]:
  p.set_viewport_size(dict(width=w,height=844))
  for i in range(4):
   assert e(f"go({i});document.documentElement.scrollWidth")<=w,(w,i)
 assert e("!svg().includes('NaN')")
 with p.expect_download(timeout=5000) as dl:e('png()')
 assert dl.value.path().stat().st_size>1000
 snap=e('JSON.stringify(S)')
 def load(name,data):
  e('imports()')
  p.locator('#files').set_input_files(dict(name=name,mimeType='application/octet-stream',buffer=data))
  e('processFiles()')
  assert not e("$('dialog').open"),e("$('#box').innerText")
 for enc in ['gbk','utf8']:
  load('t.csv','岗位,编制,岗位职责\n测试,3,"汇总统计；归档文件；沟通协调"'.encode(enc))
  assert e('T.length==3&&H==3')
 for word in [True,False]:
  z=io.BytesIO()
  with zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED) as f:
   if word:f.writestr('word/document.xml','<w:p xmlns:w="urn:w"><w:t>汇总报表；沟通协调；统计台账</w:t></w:p>')
   else:f.writestr('xl/worksheets/sheet1.xml','<sheet><row><c r="B1"><v>岗位职责</v></c></row><row><c r="B2"><v>汇总报表；沟通协调；统计台账</v></c></row></sheet>')
  load('t.docx' if word else 't.xlsx',z.getvalue())
  assert e('T.length==3&&H==1')
 load('test.lego.json',snap.encode())
 assert e('JSON.stringify(S)')==snap
 p.set_default_timeout(3500)
 p.locator('.lanes .brick button').first.click()
 p.locator('#tw').fill('33')
 p.locator('form button').click()
 assert e('T.some(t=>t.w===33)&&S.roles.every(r=>sum(r.tasks,"w")==100)')
 p.keyboard.press('Control+z')
 assert e('JSON.stringify(S)')==snap
 p.locator('header .primary').click()
 p.locator('#paste').fill('岗位名称：招聘专员\n编制：3\n简历初筛；面试安排；沟通协调\n===\n岗位名称：测试\n<img src=x onerror=alert(1)>；统计台账；材料归档')
 p.locator('dialog .primary').click()
 assert e('S.roles.length===2&&Math.abs(H-4)<1e-6&&!document.querySelector("img")')
 e("resetDemo()")
 for i in range(4):
  help_button=p.locator('.metricHelp button').nth(i)
  help_button.hover()
  assert p.locator('[role=tooltip]').nth(i).is_visible()
  help_button.click()
  assert p.locator('dialog').is_visible()
  p.keyboard.press('Escape')
 assert e("setP(0);document.querySelector('#tip3').textContent.includes('0.0%')")
 assert not errors,errors
 print('PASS')
 b.close()



