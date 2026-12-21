import sys, tempfile, threading, subprocess, json, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from pptx import Presentation
from test_v2 import suite,ROOT
from test_workflows import browser_cases
from server import make_server

def release_case(browser):
 p=browser.new_page(offline=True)
 p.set_default_timeout(6000)
 errors=[]
 p.on('pageerror',lambda exc:errors.append(str(exc)))
 p.goto((ROOT/'dist/技能乐高_V2.0.html').as_uri())
 p.get_by_text('完整教学案例',exact=True).first.click()
 p.get_by_text('载入案例',exact=True).click()
 assert p.evaluate('valid(S)&&S.people.length===2')
 p.get_by_role('button',name='报告与导出 ↗').click()
 with p.expect_download() as dl:
  p.locator('.rpt-toolbar button.primary').click()
 slides=Presentation(dl.value.path())
 assert len(slides.slides)==6
 dl.value.save_as(ROOT/'dist/教学案例_管理层简报.pptx')
 p.evaluate("window.print=()=>{};reportExport('print',false)")
 pdf=p.pdf(format='A4',print_background=True)
 assert pdf.startswith(b'%PDF') and len(pdf)>10000
 p.evaluate("dispatchEvent(new Event('afterprint'))")
 p.evaluate("go(7)")
 p.fill('#view input[type=search]','流程编排')
 assert p.locator('#skillMatrix tbody tr').count()==1
 p.fill('#view input[type=search]','')
 p.evaluate("go(4);setP(100);setP(0);go(0);setP(40)")
 assert p.evaluate('S.roles.every(r=>sum(r.tasks,"w")===100)')
 p.evaluate("""() => {S=structuredClone(demo);S.roles=Array.from({length:150},(_,j)=>({...structuredClone(demo.roles[0]),n:'测试'+j,tasks:demo.roles[0].tasks.map(t=>({...t,id:uid(),k:['技能'+j]}))}));go(7)}""")
 assert p.locator('#skillMatrix tbody tr').count()==60
 p.get_by_text('下一组技能',exact=True).click()
 p.get_by_text('下一组岗位',exact=True).click()
 for i in [0,1,2,3,4,7,13]:
  p.evaluate(f'go({i})')
  assert p.evaluate("Math.abs(sum(T,'y')+R-H)<1e-6")
 assert not errors,errors
 print('Executive sample, PDF, 750 tasks and matrix pagination PASS')
 p.close()

with tempfile.TemporaryDirectory() as td, make_server('127.0.0.1',0,Path(td)/'trial.sqlite') as httpd,sync_playwright() as pw:
 threading.Thread(target=httpd.serve_forever,daemon=True).start()
 b=pw.chromium.launch(channel='chrome',headless=True,timeout=15000)
 try:
  release_case(b)
  browser_cases(b,'http://127.0.0.1:'+str(httpd.server_port)+'/')
  suite(b,Path(td))
 finally:
  httpd.shutdown()
  b.close()
print('PASS: local release')
