"""Portable end-user release. Never include workspace data or runtime configuration."""
from pathlib import Path
import zipfile
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import deepseek_server as relay

FILES = (
    '启动DeepSeek版.cmd',
    'deepseek_server.py',
    'DeepSeek使用说明.md',
    'dist/技能乐高_V2.1_DeepSeek.html',
    'dist/技能乐高_V2.0_使用手册.pdf',
    '启动协作版.cmd',
    'server.py',
    '专用协作说明.md',
    'dist/技能乐高_V2.0.html',
)
NAME = '技能乐高 V2.1 DeepSeek'
INTRO = """技能乐高 V2.1  ·  DeepSeek 岗位分析

先解压整个压缩包，保留 dist 子目录。

1. 已安装 Python 3 的 Windows 电脑请双击「启动DeepSeek版.cmd」。
   也可以直接用 Chrome 或 Edge 打开 dist 目录里的「技能乐高_V2.1_DeepSeek.html」。
2. 点击「DeepSeek 设置」，填写自己的 API Key，测试连接。
3. 点击「导入 JD」，上传文件或点「填入示例」。
4. 核对要发送的正文，移除敏感内容，勾选授权后再点「发送并分析」。
5. 核对引用原文和任务工时后，确认采用。关闭页面之前请保存快照。

在线分析可能计费。仅使用离线功能时不需要密钥。
详细说明见「DeepSeek使用说明.md」。推演和报告功能见 dist 内 V2.0 使用手册。
若需多人课堂协作，请在单机版保存快照，启动协作版后再导入快照。
"""


def package():
    # Check both static and loopback configurations before publishing the archive.
    html = relay.PAGE.read_text(encoding='utf8')
    assert "connect-src https://api.deepseek.com;" in html
    assert 'window.DS_ENV=false;' in html
    assert "connect-src 'self';" in relay.local_page(relay.PAGE, False).decode('utf8')
    assert "connect-src 'none';" in (ROOT/'dist/技能乐高_V2.0.html').read_text('utf8')
    dest = ROOT/'dist/技能乐高_V2.1_DeepSeek完整包.zip'
    with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as out:
        out.writestr(NAME+'/先读我.txt', INTRO.replace('\n', '\r\n').encode('utf-8-sig'))
        for file in FILES:
            out.write(ROOT/file, NAME+'/'+file)
    with zipfile.ZipFile(dest) as z:
        assert z.testzip() is None
        assert len(z.namelist()) == 1+len(FILES)
        for file in FILES:
            assert z.read(NAME+'/'+file) == (ROOT/file).read_bytes()
        print(dest, len(z.namelist()), 'files', dest.stat().st_size, 'bytes, integrity PASS')


if __name__ == '__main__':
    package()
