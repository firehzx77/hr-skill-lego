"""DeepSeek import acceptance tests. Intercept all HTTP(S), including error cases."""
import json
import io
import os
from pathlib import Path
import sys
import threading
from unittest.mock import patch

from playwright.sync_api import expect, sync_playwright


APP = Path(__file__).resolve().parents[1] / 'dist' / '技能乐高_V2.1_DeepSeek.html'
sys.path.insert(0, str(APP.parents[1]))
import deepseek_server

ENDPOINT = 'https://api.deepseek.com'
MODELS = ['deepseek-flash', 'deepseek-v4-pro']
KEY = 'fake-key-only-for-intercepted-requests'
REDACT = ['13812345678', 'example@example.org', '110101199001011234']
PRIVATE = ['上级组织私密标记', '人才中心私密标记', '919191', '内部流程私密标记',
           '未勾选的保密职责', '华耀智造集团', *REDACT]


def answer(quote):
    return dict(mission='梳理流程', tasks=[dict(
        n='流程核验', w=100, l=False, k=['校验'], c='综合运营支持',
        input='表格', output='核对表', knowledge='审核要求', checkpoint='检查异常项',
        reason='输入输出可核对', axes=[3] * 6, evidence=quote)])


class DeepSeekMock:
    def __init__(self):
        self.seen = []
        self.calls = []
        self.failures = {}
        self.http_error = None

    def respond(self, route):
        req = route.request
        headers = {'Access-Control-Allow-Origin': '*',
                   'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
                   'Access-Control-Allow-Headers': 'Authorization, Content-Type'}
        if req.method == 'OPTIONS':
            route.fulfill(status=204, headers=headers)
            return
        self.seen.append((req.method, req.url))
        assert req.headers['authorization'] == 'Bearer ' + KEY
        if req.url == ENDPOINT + '/models':
            assert req.method == 'GET' and not req.post_data
            route.fulfill(headers=headers, json={'data': [{'id': m} for m in MODELS]})
            return
        assert req.method == 'POST' and req.url == ENDPOINT + '/chat/completions'
        body = req.post_data_json
        self.calls.append(body)
        assert body['model'] in MODELS
        assert not body['stream'] and body['response_format'] == {'type': 'json_object'}
        assert body['thinking'] == {'type': 'disabled'} and body['max_tokens'] == 8192
        assert [m['role'] for m in body['messages']] == ['system', 'user']
        assert 'json' in body['messages'][0]['content'].lower()
        assert all(x not in req.post_data for x in [*PRIVATE, KEY, 'fake-private-file'])
        if self.http_error:
            route.fulfill(status=self.http_error, headers=headers,
                          json={'error': {'message': 'RAW_SERVER_DETAILS ' + KEY}})
            return
        source = body['messages'][1]['content']
        quote = next(s for s in ['汇总台账', '薪资核算', '统计报名', '面试安排'] if s in source)
        result = answer(quote)
        failure = self.failures.get(quote)
        if failure == 'evidence':
            result['tasks'][0]['evidence'] = '完全不存在的工作内容'
        if failure == 'hours':
            result['tasks'][0]['w'] = 95
        content = '   ' if failure == 'blank' else json.dumps(result, ensure_ascii=False)
        route.fulfill(headers=headers, json={
            'choices': [{'message': {'content': content}, 'finish_reason': 'stop'}],
            'usage': {'prompt_tokens': 1000, 'completion_tokens': 222, 'total_tokens': 1222}
        })


def suite(browser):
    p = browser.new_page(offline=True, viewport={'width': 1280, 'height': 820})
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror', lambda exc: errors.append(str(exc)))
    p.on('dialog', lambda dialog: dialog.accept())
    mock = DeepSeekMock()
    p.goto(APP.as_uri())
    p.route('**/*', mock.respond)
    run = p.evaluate
    original = run('JSON.stringify(S)')
    assert run('valid(S) && !window.DS_PROXY && !window.DS_ENV')

    def preview(text=None, append=False):
        run('imports()')
        assert not p.is_checked('#append')
        if append:
            p.check('#append')
        if text:
            p.fill('#paste', text)
        else:
            csv = ('事业部,部门,岗位名称,编制,人均月成本,SOP,岗位职责\n'
                   '上级组织私密标记,人才中心私密标记,核算岗,3,919191,内部流程私密标记,'
                   '薪资核算；核对台账；联系人 ' + ' '.join(REDACT))
            p.set_input_files('#files', {'name': 'fake-private-file.csv',
                                         'mimeType': 'text/csv', 'buffer': csv.encode()})
        p.click('#dsPreview')
        p.locator('#dsPayload0').wait_for(state='attached')

    def send():
        p.fill('#dsKey', KEY)
        p.check('#dsConsent')
        p.click('#dsRun')

    def commit():
        p.click('#dsCommit')
        expect(p.locator('dialog')).not_to_be_visible()
        assert run('valid(S)')

    def undo():
        run('undo()')
        assert run('JSON.stringify(S)') == original

    preview()
    assert not mock.seen
    assert p.input_value('#dsModel') == MODELS[0]
    text = p.input_value('#dsPayload0')
    assert '薪资核算' in text and all(x not in text for x in PRIVATE)
    p.fill('#dsPayload0', '薪资核算；仅发送手动校订的材料')
    p.select_option('#dsModel', MODELS[1])
    p.fill('#dsKey', KEY)
    if p.is_enabled('#dsRun'):
        p.click('#dsRun')
    assert not mock.seen
    p.click('#dsTest')
    expect(p.locator('#dsStatus')).to_contain_text('连接成功')
    assert mock.seen == [('GET', ENDPOINT + '/models')]
    p.check('#dsConsent')
    p.click('#dsRun')
    expect(p.locator('#dsAccept0')).to_be_checked()
    assert run('JSON.stringify(S)') == original
    assert len(mock.calls) == 1 and mock.calls[0]['model'] == MODELS[1]
    material = mock.calls[0]['messages'][1]['content']
    assert '仅发送手动校订的材料' in material and '核对台账' not in material
    commit()
    assert run("S.roles.length===1 && H===3 && S.roles[0].salary===919191 && tab===5")
    assert run("T.length===1 && T[0].n==='流程核验' && T[0].b===50 && T[0].l && !T[0].confirmed")
    assert run("T[0].origin.includes('DeepSeek') && T[0].evidence==='薪资核算'")
    assert KEY not in run('JSON.stringify([S, historyStack, sessionStorage, localStorage])')
    with p.expect_download() as dl:
        run('save()')
    snapshot = dl.value.path().read_text('utf8')
    assert KEY not in snapshot and json.loads(snapshot) == run('S')
    undo()
    print('Upload, consent, redaction, connection test, model, evidence, snapshot, undo PASS')

    run('imports()')
    p.fill('#paste', '岗位名称：试用\n汇总台账；整理文档')
    p.click('#dsOffline')
    expect(p.locator('dialog')).not_to_be_visible()
    assert run("S.roles.length===1 && T.length===2 && valid(S)")
    assert len(mock.seen) == 2
    undo()
    print('Ordinary offline import does not use configured key PASS')

    mock.failures = {'统计报名': 'evidence'}
    preview('岗位名称：运营专员\n汇总台账；文档归档\n===\n岗位名称：培训专员\n统计报名；反馈整理', append=True)
    send()
    expect(p.locator('#dsRetry')).to_be_visible()
    expect(p.locator('#dsAccept0')).to_be_checked()
    assert len(mock.calls) == 3 and run('JSON.stringify(S)') == original
    mock.failures.clear()
    p.click('#dsRetry')
    expect(p.locator('#dsAccept1')).to_be_checked()
    assert len(mock.calls) == 4 and '统计报名' in mock.calls[-1]['messages'][1]['content']
    commit()
    assert run('S.roles.length===12 && S.roles.slice(-2).every(r=>r.tasks.length===1)')
    undo()
    print('Mixed batch, bad evidence, retry failed only, append PASS')

    mock.failures = {'面试安排': 'hours', '统计报名': 'blank'}
    preview('岗位名称：招聘\n面试安排；候选人沟通\n===\n岗位名称：培训\n统计报名；反馈整理')
    send()
    p.click('#dsFallback')
    expect(p.locator('#dsAccept0')).not_to_be_checked()
    expect(p.locator('#dsAccept1')).not_to_be_checked()
    assert run('JSON.stringify(S)') == original
    p.check('#dsAccept0')
    commit()
    assert run("S.roles.length===1 && S.roles[0].origin==='规则推算' && T.length===2")
    undo()
    print('Invalid hours and blank response, explicit offline fallback, selective commit PASS')

    mock.http_error = 401
    count = len(mock.calls)
    preview('岗位名称：招聘\n面试安排；候选人沟通')
    send()
    expect(p.locator('#dsFallback')).to_be_visible()
    assert len(mock.calls) == count + 1
    assert all(x not in p.inner_text('#box') for x in ['RAW_SERVER_DETAILS', KEY])
    p.keyboard.press('Escape')
    assert run('JSON.stringify(S)') == original
    assert not errors, errors
    print('Rejected credentials, safe error, cancel PASS')

    mock.http_error = None
    mock.failures.clear()
    count = len(mock.calls)
    preview('岗位名称：招聘\n面试安排；核实信息\n===\n岗位名称：限制岗位\n未勾选的保密职责')
    p.check('#dsConsent')
    p.locator('#dsDocs summary').nth(1).click()
    p.uncheck('#dsUse1')
    assert not p.is_checked('#dsConsent')
    send()
    expect(p.locator('#dsAccept0')).to_be_checked()
    p.keyboard.press('Escape')
    assert len(mock.calls) == count + 1 and run('JSON.stringify(S)') == original
    print('Consent resets on edit, excluded roles never sent, close leaves state intact PASS')

    count = len(mock.calls)
    run('imports()')
    p.set_input_files('#files', {'name': 'backup.lego.json', 'mimeType': 'application/json',
                                 'buffer': snapshot.encode()})
    p.click('#dsPreview')
    expect(p.locator('#dsError')).to_contain_text('快照')
    assert run('JSON.stringify(S)') == original
    p.click('#dsOffline')
    expect(p.locator('dialog')).not_to_be_visible()
    assert run('S') == json.loads(snapshot) and len(mock.calls) == count
    run('go(5)')
    p.get_by_role('button', name='DeepSeek 分析', exact=True).click()
    p.fill('#dsPayload0', '薪资核算；检查历史数据')
    send()
    expect(p.locator('#dsAccept0')).to_be_checked()
    assert run('S') == json.loads(snapshot)
    commit()
    assert run("S.roles.length===1 && S.roles[0].salary===919191 && T[0].l")
    assert len(mock.calls) == count + 1
    run('undo()')
    assert run('S') == json.loads(snapshot)
    p.click('#env')
    p.click('#dsClear')
    p.click('#dsTest')
    expect(p.locator('#dsError')).to_contain_text('API Key')
    assert not errors, errors
    print('Offline-only snapshot, current role analysis, clear session key PASS')
    p.keyboard.press('Escape')
    count = len(mock.calls)
    preview('岗位名称：人事专员；职责：汇总台账\n===\n岗位名称：培训专员\n统计报名')
    p.click('#dsNone')
    expect(p.locator('#dsSummary0')).to_contain_text('不发送')
    p.click('#dsAll')
    assert p.input_value('#dsTitle0') == '人事专员'
    assert '汇总台账' in p.input_value('#dsPayload0')
    mock.http_error = 402
    send()
    expect(p.locator('#dsRetry')).to_be_visible()
    assert len(mock.calls) == count + 1
    expect(p.locator('#dsPanel')).to_contain_text('尚未发送')
    p.keyboard.press('Escape')
    mock.http_error = None
    assert run('S') == json.loads(snapshot)
    print('Batch selection, inline JD, stop on balance error PASS')

    # A pending first response must never launch the second role after cancellation.
    pending = []
    p.route(ENDPOINT + '/chat/completions', lambda route: pending.append(route))
    preview('岗位名称：运营岗\n汇总台账\n===\n岗位名称：培训岗\n统计报名')
    with p.expect_request(ENDPOINT + '/chat/completions'):
        send()
    p.click('#dsStop')
    expect(p.locator('#dsRetry')).to_be_visible()
    assert len(pending) == 1 and run('S') == json.loads(snapshot)
    pending[0].abort('aborted')
    p.keyboard.press('Escape')
    p.unroute(ENDPOINT + '/chat/completions')
    print('Stop in-flight batch, no changes PASS')

    from docx import Document
    from openpyxl import Workbook
    for ext in ('docx', 'xlsx'):
        buf = io.BytesIO()
        if ext == 'docx':
            doc = Document()
            doc.add_paragraph('岗位名称：人力运营专员\n部门：组织运营\n编制：8')
            doc.add_paragraph('汇总台账，跟踪考勤分析结果。')
        else:
            doc = Workbook()
            doc.active.append(['岗位名称', '部门', '编制', '岗位职责'])
            doc.active.append(['人力运营专员', '组织运营', 8, '汇总台账；考勤分析'])
        doc.save(buf)
        run('imports()')
        p.set_input_files('#files', dict(name='岗位.' + ext, mimeType='application/octet-stream',
                                        buffer=buf.getvalue()))
        p.click('#dsPreview')
        p.click('#dsBack')
        p.click('#dsPreview')
        assert p.input_value('#dsHC0') == '8'
        send()
        commit()
        assert run("S.roles[0].d==='组织运营'&&H===8&&T[0].evidence==='汇总台账'")
        run('undo()')
    assert not errors, errors
    print('DOCX, XLSX, return to file picker PASS')
    p.close()


def local_suite(browser):
    """Use the actual loopback launcher with a stub instead of its HTTPS transport."""
    forwarded = []

    def stub(route, key, body):
        forwarded.append((route, key, body))
        if route == '/ds/models':
            result = {'data': [{'id': m} for m in MODELS]}
        else:
            result = {'choices': [{'message': {'content': json.dumps(answer('汇总台账'))},
                                   'finish_reason': 'stop'}]}
        return 200, json.dumps(result).encode()

    with patch.dict(os.environ, DEEPSEEK_API_KEY=KEY), patch.object(deepseek_server, 'upstream', stub), \
            deepseek_server.make_server(port=0, page=APP) as service:
        threading.Thread(target=service.serve_forever, daemon=True).start()
        p = browser.new_page(viewport={'width': 390, 'height': 820})
        p.set_default_timeout(5000)
        url = 'http://' + service.host + '/'
        errors = []
        p.on('pageerror', lambda exc: errors.append(str(exc)))
        p.on('dialog', lambda dialog: dialog.accept())

        def restrict(route):
            req = route.request
            if req.url not in {url, url + 'ds/models', url + 'ds/chat', url + 'favicon.ico'}:
                errors.append(req.url)
                route.abort()
                return
            assert KEY not in str(req.headers) + str(req.post_data)
            route.continue_()

        p.route('**/*', restrict)
        try:
            p.goto(url)
            assert p.evaluate('window.DS_PROXY && window.DS_ENV')
            assert KEY not in p.content()
            p.evaluate('imports()')
            p.fill('#paste', '岗位名称：数据专员\n汇总台账；制作报表')
            p.click('#dsPreview')
            p.click('#dsTest')
            expect(p.locator('#dsStatus')).to_contain_text('连接成功')
            p.check('#dsConsent')
            p.click('#dsRun')
            expect(p.locator('#dsAccept0')).to_be_checked()
            p.click('#dsCommit')
            assert p.evaluate("valid(S) && T.length===1 && T[0].origin.includes('DeepSeek')")
            assert [x[0] for x in forwarded] == ['/ds/models', '/ds/chat']
            assert all(x[1] == KEY for x in forwarded)
            assert '汇总台账' in json.loads(forwarded[1][2])['messages'][1]['content']
            assert KEY not in p.content()
            assert not errors, errors
            print('Browser to loopback server, environment credential, narrow layout PASS')
        finally:
            p.close()
            service.shutdown()


if __name__ == '__main__':
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True, timeout=14000)
        try:
            suite(chrome)
            local_suite(chrome)
        finally:
            chrome.close()
