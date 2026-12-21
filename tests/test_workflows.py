import json, tempfile, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from server import make_server,Handler
Handler.log_message=lambda *args:None
def browser_cases(b,url):
 errors=[]
 def page(href):
  p=b.new_page()
  p.set_default_timeout(6000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('dialog',lambda d:d.accept())
  p.goto(href)
  return p
 def click(p,label):p.get_by_role('button',name=label,exact=True).first.click()
 def register(p,user):
  p.evaluate('go(11)')
  p.fill('#tmName',user)
  p.fill('#tmPass','offline-test-2026')
  click(p,'注册并登录')
  p.get_by_text('创建分组课堂',exact=True).wait_for()
 t=page(url)
 register(t,'teacher')
 click(t,'＋ 保存为新项目')
 t.fill('#tmTitle','试点 01')
 click(t,'确认保存')
 t.get_by_text('试点 01',exact=True).wait_for()
 t.evaluate('go(13);setP(20);go(11)')
 click(t,'保存新版本')
 t.get_by_text('试点 01 · V2',exact=True).wait_for()
 click(t,'创建分组课堂')
 t.fill('#tmTitle','共创课堂')
 t.fill('#tmGroups','2')
 click(t,'确认保存')
 click(t,'邀请')
 code=t.locator('#box input').input_value()
 t.locator('#tmQR svg').wait_for()
 t.keyboard.press('Escape')
 click(t,'共创计时')
 click(t,'开始共创')
 s=page(code)
 register(s,'learner')
 click(s,'加入邀请中的小组')
 click(s,'确认加入')
 click(s,'打开')
 s.locator('.vMap').wait_for()
 assert s.evaluate('S.p===20')
 s.evaluate("go(13);setP(60);go(11)")
 click(s,'提交小组成果')
 s.get_by_text('已交',exact=True).first.wait_for()
 click(t,'刷新')
 t.get_by_text('已交',exact=True).first.wait_for()
 click(t,'投影看板')
 t.locator('.tm-projection').wait_for()
 assert '66.5%' in t.locator('.tm-projection').inner_text()
 assert not errors,errors
 print('Project and classroom PASS')
 p=page((ROOT/'dist/技能乐高_V2.0_AI增强版.html').as_uri())
 req=[]
 def reply(route):
  rq=route.request
  if rq.method=='OPTIONS':
   route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'*'})
   return
  a=rq.post_data_json
  req.append(a)
  assert rq.headers['authorization']=='Bearer fake-key'
  answer=dict(mission='流程梳理',tasks=[dict(n='流程核验',w=100,l=False,k=['校验'],c='流程',input='表格',output='核对表',knowledge='审核要求',checkpoint='检查异常项',reason='有标准',axes=[3,3,3,3,3,3],evidence=a['messages'][1]['content'][:4])])
  route.fulfill(status=200 if len(req)==1 else 401,headers={'Access-Control-Allow-Origin':'*'},json=dict(choices=[dict(message=dict(content=json.dumps(answer)))]))
 p.route('https://example.invalid/**',reply)
 for i in [0,1]:
  p.evaluate("go(5);JDlab.model()")
  p.fill('#labEndpoint','https://example.invalid/model')
  p.fill('#labModel','test')
  p.fill('#labKey','fake-key')
  click(p,'检查并发送')
  p.locator('#labAccept0').wait_for()
  if i==0:
   click(p,'替换所选岗位')
   assert p.evaluate("valid(S)&&T[0].n==='流程核验'&&T[0].b===50&&!JSON.stringify(S).includes('fake-key')")
   p.evaluate('resetDemo()')
  else:
   assert '已回退' in p.locator('#box').inner_text()
   assert not p.locator('#labAccept0').is_checked()
   p.keyboard.press('Escape')
 assert not errors,errors
 assert len(req)==2
 print('AI mock success & fallback PASS')
 p.evaluate("go(6);JDlab.apply();go(5);JDlab.hours()")
 p.fill('#labFreq','500')
 p.fill('#labMin','6')
 assert '0.3125' in p.locator('#labCalc').inner_text()
 click(p,'保存测量')
 assert p.evaluate("T[0].w===16&&valid(S)")
 p.evaluate("go(13);FutureV.plan(-1)")
 p.fill('#invName','业务支持')
 p.fill('#invFTE','3')
 p.locator('#vForm .primary').click()
 assert p.evaluate("S.plans[0].v===3&&valid(S)")
 p.evaluate('setP(0);FutureV.rebalance()')
 click(p,'确认调整')
 assert p.evaluate("S.plans[0].v===0&&valid(S)")
 p.evaluate('go(1);agentUI.edit(0)')
 p.locator('#vForm .primary').click()
 assert p.evaluate("S.agentPlans.length===1&&valid(S)")
 assert not errors,errors
 print('Assessment, workload, allocation, agent planning PASS')
 for x in (s,t,p):x.close()
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as td,make_server('127.0.0.1',0,Path(td)/'test.sqlite3') as srv,sync_playwright() as pw:
  threading.Thread(target=srv.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel='chrome',headless=True,timeout=14000)
  try:browser_cases(b,'http://127.0.0.1:'+str(srv.server_port)+'/')
  finally:srv.shutdown();b.close()
