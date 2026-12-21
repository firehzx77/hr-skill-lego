"""V2.2 browser acceptance. Offline contexts, dummy credentials and intercepted responses."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/'dist/技能乐高_V2.2_智能体版.html'
FAKE='fake-studio-test-only'

def test_flow(b):
    p=b.new_page(offline=True,viewport={'width':1340,'height':915})
    p.set_default_timeout(5500)
    errors=[]
    calls=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto(APP.as_uri())
    def reply(route):
        r=route.request
        if r.method=='OPTIONS':
            return route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type'})
        assert r.url=='https://api.deepseek.com/chat/completions'
        assert r.headers['authorization']=='Bearer '+FAKE
        assert r.method=='POST'
        a=r.post_data_json
        assert 'json' in a['messages'][0]['content']
        assert all(token not in r.post_data for token in [FAKE,'13812345678','组织发展负责人','用人部门经理','华耀智造集团','本机复核人'])
        calls.append(a)
        evidence='编制台账' if len(calls)==1 else '材料外的引文'
        raw=json.dumps({'draft':'<b>交付草案</b>','issues':['待核对事项'],'evidence':[evidence]})
        route.fulfill(json={'choices':[{'message':{'content':raw}}],'usage':{'total_tokens':205}},
                      headers={'Access-Control-Allow-Origin':'*'})
    p.route('**/*',reply)
    e=p.evaluate
    click=p.click
    def close():
        p.keyboard.press('Escape')
        expect(p.locator('dialog')).not_to_be_visible()
    def commit():
        click('#duSave')
        expect(p.locator('dialog')).not_to_be_visible()
        assert e('valid(S)')
    def download(index):
        with p.expect_download() as event:
            e(f'Duties.exportJSON({index})')
        return json.loads(event.value.path().read_text('utf-8'))
    def layout():
        assert e("Array.from(document.querySelectorAll('dialog[open],#duForm,#dtPanel,.duBoard')).every(x=>x.scrollWidth<=x.clientWidth+2)")
    assert e('valid(S)')
    e('go(1)')
    before=e('JSON.stringify(S)')
    click('#dutyNew')
    click('#duSave')
    expect(p.locator('#duError')).to_contain_text('名称')
    close()
    p.locator('.dutyFrom').first.click()
    p.fill('#du_owner','业务主管')
    p.fill('#du_reviewer','本机复核人')
    layout()
    commit()
    assert e('S.duties.length===1&&S.duties[0].taskIds.length>0')
    data=download(0)
    assert data['schema']=='skill-lego.duty.v1' and data['deployment']==False
    assert len(data['tasks'])==len(data['definition']['taskIds'])
    assert data['estimate']==e('Duties.context(S.duties[0]).hours')
    assert abs(data['estimate']['base']-data['estimate']['saved']-data['estimate']['kept'])<.02
    e('Duties.pilot(0)')
    assert float(p.input_value('#pilotBase'))==data['estimate']['base']
    click('#vForm .primary')
    assert e("tab===10&&valid(S)&&S.pilots[0].dutyId===S.duties[0].id")
    e('go(1);Duties.pilot(0)')
    click('#vForm .primary')
    assert e('S.pilots.length===1')
    e('go(1);Duties.edit(0)')
    p.fill('#du_n','复核助手')
    commit()
    assert e("reportData()[6].rows.some(row=>row[0]==='复核助手')&&reportData().length===14")
    print('Group, hours, definition, pilot and reporting PASS')
    click('#dutyNew')
    p.select_option('#duTemplate','jd')
    p.fill('#du_n',' 复核助手 ')
    click('#duSave')
    expect(p.locator('#duError')).to_contain_text('已存在')
    p.fill('#du_n','JD 初稿助手')
    commit()
    assert e('S.duties[0].taskIds.length===0')
    assert download(0)['estimate'] is None
    e('Duties.pilot(0)')
    assert not p.input_value('#pilotBase')
    close()
    click('#env')
    p.fill('#dsKey',FAKE)
    click('#dsSave')
    e('DutyTrial.open(0)')
    click('#dtSample')
    p.select_option('#dtScenario','conflict')
    click('#dtLocal')
    expect(p.locator('#dtResult')).to_contain_text('转人工')
    assert p.is_disabled('#dtPreview') and not calls
    p.select_option('#dtScenario','normal')
    p.fill('#dtMaterial','编制台账示例 13812345678')
    click('#dtPreview')
    assert '13812345678' not in p.inner_text('#dtUser')
    assert p.is_disabled('#dtSend')
    p.check('#dtConsent')
    p.fill('#dtMaterial','编制台账示例 13812345678。试运行隐私标记')
    assert not p.is_checked('#dtConsent') and not calls
    click('#dtPreview')
    p.check('#dtConsent')
    click('#dtSend')
    expect(p.locator('#dtResult')).to_contain_text('<b>交付草案</b>')
    assert '编制台账' in p.inner_text('#dtResult')
    p.check('#dtConsent')
    click('#dtSend')
    expect(p.locator('#dtError')).to_contain_text('未通过校验')
    close()
    assert len(calls)==2
    snapshot=e('JSON.stringify(S)')
    assert all(s not in snapshot for s in (FAKE,'试运行隐私标记','交付草案'))
    print('Consent, privacy, mocked DeepSeek evidence and conflict gate PASS')
    e('Duties.remove(0)')
    click('#duDelete')
    assert e('S.duties.length===1')
    e('undo()')
    assert e('JSON.stringify(S)')==snapshot
    e('loadV2('+before+')')
    assert e('!S.duties')
    e('loadV2('+snapshot+');go(1)')
    assert e('valid(S)&&S.duties.length===2')
    p.set_viewport_size({'width':390,'height':844})
    layout()
    e('Duties.edit(0)')
    layout()
    p.fill('#duTaskSearch','')
    t=e("T.find(x=>x.l).n")
    p.fill('#duTaskSearch',t)
    p.locator('#duTaskList input').first.check()
    commit()
    e('DutyTrial.open(0)')
    assert p.is_disabled('#dtPreview')
    click('#dtSample')
    click('#dtLocal')
    expect(p.locator('#dtResult')).to_contain_text('转人工')
    layout()
    close()
    e("S.duties[0].taskIds.push('missing-id');render();Duties.edit(0)")
    click('#duSave')
    expect(p.locator('#duError')).to_contain_text('解除')
    p.check('#duDrop')
    commit()
    assert e('Duties.context(S.duties[0]).missing===0')
    assert not errors,errors
    print('Undo, snapshot, mobile layout, locked task and stale link handling PASS')
    p.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,timeout=16000)
        try:
            test_flow(b)
        finally:b.close()

