"""Exercise the V2.2 build and original JD workflow with only a mock upstream."""
from pathlib import Path
import sys
import json
from unittest.mock import patch
import threading
from playwright.sync_api import sync_playwright, expect
from test_duties import APP, ROOT, test_flow, FAKE
import test_deepseek
import deepseek_server as relay

def studio(browser):
    seen=[]
    def upstream(route,key,body):
        assert key == FAKE and route == '/ds/chat'
        payload=json.loads(body)
        seen.append(payload)
        assert payload['model']=='deepseek-flash'
        assert '岗位说明书' in payload['messages'][1]['content']
        result={'draft':'拟写招聘职责，待复核。','evidence':['招聘专员每周'],'issues':[]}
        return 200,json.dumps({'choices':[{'message':{'content':json.dumps(result)}}]}).encode()
    with patch.dict('os.environ', DEEPSEEK_API_KEY=FAKE), patch.object(relay,'upstream',upstream), relay.make_server(0,studio=True) as srv:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        url='http://'+srv.host+'/'
        p=browser.new_page(viewport=dict(width=1420,height=900))
        p.set_default_timeout(7000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        def intercept(route):
            if route.request.url in (url,url+'ds/chat',url+'favicon.ico'):
                assert FAKE not in str(route.request.headers)+str(route.request.post_data)
                route.continue_()
            else:
                errors.append(route.request.url)
                route.abort()
        p.route('**/*',intercept)
        try:
            p.goto(url)
            assert p.evaluate('DS_PROXY && DS_ENV && !!Duties')
            p.evaluate('go(1)')
            p.click('#dutyNew')
            p.select_option('#duTemplate','jd')
            p.locator('dialog').screenshot(path=str(ROOT/'tests/du-create.png'))
            p.click('#duSave')
            p.evaluate("DutyTrial.open(0)")
            p.click('#dtSample')
            p.click('#dtPreview')
            p.check('#dtConsent')
            p.click('#dtSend')
            expect(p.locator('#dtResult')).to_contain_text('拟写招聘职责')
            p.keyboard.press('Escape')
            p.screenshot(path=str(ROOT/'tests/du-board.png'))
            assert len(seen)==1 and FAKE not in p.content()
            p.evaluate('Duties.from(0)')
            p.fill('#du_owner','示例负责人')
            p.fill('#du_reviewer','示例复核人')
            p.click('#duSave')
            p.evaluate('Duties.from(0)')
            p.fill('#du_n','第二个方案')
            p.fill('#du_owner','示例负责人')
            p.fill('#du_reviewer','示例复核人')
            p.click('#duSave')
            expect(p.locator('.duBoard')).to_contain_text('共用')
            assert p.evaluate('S.duties.length===3&&valid(S)')
            p.evaluate('Duties.show(0)')
            with p.expect_download() as f:p.click('#duMD')
            assert '第二个方案' in f.value.path().read_text('utf8')
            p.keyboard.press('Escape')
            with p.expect_download() as f:p.evaluate('save()')
            snapshot=f.value.path().read_bytes()
            assert FAKE.encode() not in snapshot and '拟写招聘职责'.encode() not in snapshot
            p.evaluate('resetDemo();imports()')
            p.set_input_files('#files',dict(name='test.lego.json',mimeType='application/json',buffer=snapshot))
            p.click('#dsOffline')
            expect(p.locator('dialog')).not_to_be_visible()
            assert p.evaluate('S.duties.length===3&&valid(S)')
            p.evaluate('go(12)')
            with p.expect_download(timeout=15000) as doc:p.evaluate("reportExport('docx',true)")
            from docx import Document
            report=Document(doc.value.path())
            assert len(report.tables)==14 and '第二个方案' in report.tables[6].cell(1,0).text
            assert not errors,errors
            print("V2.2 proxy, environment key, overlap, MD, snapshot and Word report PASS")
        finally:
            p.close()
            srv.shutdown()

if __name__=='__main__':
    assert APP==relay.STUDIO_PAGE
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,timeout=15000)
        try:
            studio(browser)
            test_flow(browser)
            test_deepseek.APP=APP
            test_deepseek.suite(browser)
            test_deepseek.local_suite(browser)
        finally:browser.close()

