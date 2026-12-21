"""V2.2 user bundle. Only public deliverables and their local launchers."""
from pathlib import Path
import zipfile

from package_v21 import FILES as PREVIOUS, ROOT, relay

FILES = ('启动智能体版.cmd', '智能体职能创建指南.md', 'dist/' + relay.STUDIO_APP, *PREVIOUS)
NAME = '技能乐高 V2.2 智能体版'
INTRO = """技能乐高 V2.2   智能体职能创建

请先解压整个文件夹，保留 dist 子目录。
Windows 电脑已装 Python 3 时请双击「启动智能体版.cmd」。
也可以直接双击 dist 里的「技能乐高_V2.2_智能体版.html」。

快速体验
1. 打开左侧「智能体规划」，点击「新建职能」。
2. 选择「岗位说明书起草助手」，调整负责人和复核要求后点击「保存职能」。
3. 点击「试运行」和「填入虚构示例」，选择「本机规则演练」。
4. 如需在线生成草案，请先在顶部配置 DeepSeek，核对试运行发送内容并单独授权。
5. 点击「规格与导出」查看交付要求，点击「发起试点」跟踪实际工时和质量。
6. 刷新或关闭前点击「保存快照」。

详细步骤及当前边界见「智能体职能创建指南.md」。
新版已包含 V2.1 的岗位分析。旧版入口仅用于兼容。
协作版需单独启动，管理职能请使用 V2.2 页面。
"""

def package():
    assert len(FILES) == len(set(FILES))
    assert relay.STUDIO_PAGE.name == relay.STUDIO_APP
    for use_key in (False, True):
        app = relay.local_page(relay.STUDIO_PAGE, use_key).decode('utf8')
        assert "connect-src 'self'" in app and 'window.DS_PROXY=true;' in app
        assert 'window.DS_ENV=' + str(use_key).lower() + ';' in app
        assert 'window.DutyTrial=' in app and 'window.Duties=' in app and '<small>2.2</small>' in app
    assert '--studio --open' in (ROOT / FILES[0]).read_text('ascii')
    dest = ROOT / 'dist/技能乐高_V2.2_智能体完整包.zip'
    with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as out:
        out.writestr(NAME+'/先读我.txt', INTRO.replace('\n','\r\n').encode('utf-8-sig'))
        for file in FILES:
            out.write(ROOT / file, NAME + '/' + file)
    with zipfile.ZipFile(dest) as z:
        assert z.testzip() is None and len(z.namelist()) == 1 + len(FILES)
        for file in FILES:
            assert z.read(NAME+'/'+file) == (ROOT/file).read_bytes()
        print(dest, len(z.namelist()), 'files, checked', dest.stat().st_size, 'bytes')

if __name__ == '__main__':
    package()
