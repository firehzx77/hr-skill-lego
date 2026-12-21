"""Local HTTP tests. The upstream TLS client is mocked before the relay starts."""
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import threading
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import deepseek_server as ds


PAGE = "connect-src https://api.deepseek.com; window.DS_PROXY=false; window.DS_ENV=false;"
CHAT = {
    "model": "deepseek-flash",
    "messages": [
        {"role": "system", "content": "请仅输出 json"},
        {"role": "user", "content": "负责面试安排"},
    ],
    "stream": False,
    "thinking": {"type": "disabled"},
    "response_format": {"type": "json_object"},
    "max_tokens": 8192,
}


class RelayTest(unittest.TestCase):
    def setUp(self):
        tls = patch.object(ds, "HTTPSConnection")
        self.tls = tls.start()
        self.addCleanup(tls.stop)
        self.remote = self.tls.return_value
        self.result = self.remote.getresponse.return_value.__enter__.return_value
        self.result.status = 200
        self.result.read.return_value = b'{"data":[{"id":"deepseek-flash"}]}'
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        page = Path(temp.name) / ds.APP
        page.write_text(PAGE, "utf-8")
        with patch.dict(os.environ, DEEPSEEK_API_KEY="env-test-only"):
            server = ds.make_server(0, page)
        self.addCleanup(server.server_close)
        thread = threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True)
        thread.start()
        self.addCleanup(server.shutdown)
        self.server = server
        self.headers = {
            "Origin": "http://" + server.host, "X-Lego": "2.1",
            "Content-Type": "application/json",
        }

    def call(self, path="/ds/models", data=None, method="POST", changes=None, expected=200):
        headers = self.headers.copy()
        if changes:
            headers.update(changes)
        headers = {k: v for k, v in headers.items() if v is not None}
        if isinstance(data, dict):
            data = json.dumps(data, ensure_ascii=False).encode("utf-8")
        conn = HTTPConnection(self.server.host, timeout=5)
        try:
            conn.request(method, path, data, headers)
            with conn.getresponse() as r:
                content = r.read()
                self.assertEqual(r.status, expected)
                self.assertEqual(r.getheader("Cache-Control"), "no-store")
                self.assertIsNone(r.getheader("Access-Control-Allow-Origin"))
                self.assertNotIn(b"env-test-only", content)
                if expected != 200:
                    self.assertEqual(json.loads(content), {"status": expected})
                return content
        finally:
            conn.close()

    def test_local_app(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        body = self.call("/", method="GET").decode()
        self.assertIn("connect-src 'self'", body)
        self.assertIn("window.DS_PROXY=true;", body)
        self.assertIn("window.DS_ENV=true;", body)
        self.call("/deepseek_server.py", method="GET", expected=404)
        self.call("/", method="GET", changes={"Host": "localhost"}, expected=403)
        self.call("/ds/models", method="GET", expected=404)
        self.call("/ds/chat?redirect=x", data=CHAT, expected=404)
        self.tls.assert_not_called()

    def test_headers_required(self):
        for key, bad in (("Host", "wrong"), ("Origin", "null"), ("Origin", None),
                         ("X-Lego", None), ("X-Lego", "2")):
            self.call(changes={key: bad}, expected=403)
        for bad in ("Bearer ", "Bearer has spaces", "Basic key"):
            self.call(changes={"Authorization": bad}, expected=401)
        self.server.api_key = ""
        self.call(expected=401)
        self.tls.assert_not_called()

    def test_model_connection(self):
        self.assertEqual(self.call(changes={"Content-Type": None}), self.result.read.return_value)
        self.tls.assert_called_once_with("api.deepseek.com", timeout=120)
        method, path, body, headers = self.remote.request.call_args[0]
        self.assertEqual((method, path, body), ("GET", "/models", None))
        self.assertEqual(headers["Authorization"], "Bearer env-test-only")
        self.assertNotIn("Origin", headers)
        self.remote.close.assert_called_once()

    def test_explicit_key_and_chat(self):
        self.result.read.return_value = b'{"choices":[{"message":{"content":"{}"}}]}'
        for model in ("deepseek-flash", "deepseek-v4-pro"):
            request = dict(CHAT, model=model)
            reply = self.call("/ds/chat", request, changes={"Authorization": "Bearer manual-test"})
            self.assertEqual(reply, self.result.read.return_value)
            method, path, body, headers = self.remote.request.call_args[0]
            self.assertEqual((method, path), ("POST", "/chat/completions"))
            self.assertEqual(headers["Authorization"], "Bearer manual-test")
            self.assertEqual(json.loads(body), request)

    def test_only_expected_payload(self):
        self.call(data={"messages": []}, expected=400)
        self.call("/ds/chat", b"broken", expected=400)
        self.call("/ds/chat", CHAT, changes={"Content-Type": "text/plain"}, expected=415)
        self.call("/ds/chat", b"x" * (ds.MAX_REQUEST + 1), expected=413)
        for change in (
            {"stream": True}, {"stream": 0}, {"model": "other"}, {"thinking": {"type": "enabled"}},
            {"max_tokens": 8193}, {"tools": []}, {"response_format": {"type": "text"}},
            {"messages": []}, {"messages": CHAT["messages"][::-1]},
            {"messages": [CHAT["messages"][0], {"role": "user", "content": "x" * 32769}]},
            {"messages": [CHAT["messages"][0], {"role": "user", "content": " "}]},
        ):
            self.call("/ds/chat", dict(CHAT, **change), expected=400)
        self.tls.assert_not_called()

    def test_upstream_errors_are_redacted(self):
        self.result.read.return_value = b'{"error":"sensitive provider details"}'
        for code in (401, 402, 429, 503, 307):
            self.result.status = code
            self.call(expected=code if code >= 400 else 502)
        self.assertEqual(self.remote.request.call_count, 5)
        self.result.read.assert_not_called()
        self.result.status = 200
        for bad in (b"invalid", b"x" * (ds.MAX_REPLY + 1)):
            self.result.read.return_value = bad
            self.call(expected=502)
        self.remote.request.side_effect = TimeoutError()
        self.call(expected=504)
        self.remote.request.side_effect = OSError()
        self.call(expected=502)

    def test_packaged_page_if_built(self):
        if not ds.PAGE.exists():
            self.skipTest("V2.1 HTML has not been built yet")
        body = ds.local_page(ds.PAGE, False)
        for marker in (b"window.DS_ENV=false;", b"window.DS_PROXY=true;", b"connect-src 'self'"):
            self.assertIn(marker, body)


if __name__ == "__main__":
    unittest.main()
