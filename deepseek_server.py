"""Local-only launcher and fixed-route DeepSeek relay for the V2.1 and V2.2 apps."""
import argparse
from http.client import HTTPSConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from threading import BoundedSemaphore


HOST = "127.0.0.1"
PORT = 8791
STUDIO_PORT = 8792
ROOT = Path(__file__).resolve().parent
APP = "技能乐高_V2.1_DeepSeek.html"
PAGE = ROOT / "dist" / APP
STUDIO_APP = "技能乐高_V2.2_智能体版.html"
STUDIO_PAGE = ROOT / "dist" / STUDIO_APP
MAX_REQUEST = 256 * 1024
MAX_REPLY = 2 * 1024 * 1024
ROUTES = {
    "/ds/models": ("GET", "/models"),
    "/ds/chat": ("POST", "/chat/completions"),
}
OPTIONS = {
    "stream": False,
    "thinking": {"type": "disabled"},
    "response_format": {"type": "json_object"},
    "max_tokens": 8192,
}


def local_page(path, has_key):
    html = path.read_text(encoding="utf-8")
    for before, after in (
        ("window.DS_PROXY=false;", "window.DS_PROXY=true;"),
        ("window.DS_ENV=false;", f"window.DS_ENV={str(has_key).lower()};"),
        ("connect-src https://api.deepseek.com", "connect-src 'self'"),
    ):
        if html.count(before) != 1:
            raise ValueError("请检查 DeepSeek 版 HTML 文件的版本。")
        html = html.replace(before, after)
    return html.encode("utf-8")


def chat_body(obj):
    if not isinstance(obj, dict) or set(obj) != set(OPTIONS) | {"model", "messages"}:
        raise ValueError()
    if obj["model"] not in ("deepseek-flash", "deepseek-v4-pro"):
        raise ValueError()
    if (obj["stream"] is not False or type(obj["max_tokens"]) is not int
            or any(obj[k] != v for k, v in OPTIONS.items())):
        raise ValueError()
    messages = obj["messages"]
    if not isinstance(messages, list) or len(messages) != 2:
        raise ValueError()
    for item, role in zip(messages, ("system", "user")):
        if (not isinstance(item, dict) or set(item) != {"role", "content"}
                or item["role"] != role or not isinstance(item["content"], str)
                or not item["content"].strip() or len(item["content"]) > 32768):
            raise ValueError()
    # Re-encode only the validated object so duplicate JSON fields cannot bypass checks.
    return json.dumps(obj, ensure_ascii=False).encode("utf-8")


def upstream(route, key, body):
    method, path = ROUTES[route]
    headers = {"Authorization": "Bearer " + key, "Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    # HTTPSConnection validates TLS and never follows a redirect with a credential.
    conn = HTTPSConnection("api.deepseek.com", timeout=120)
    try:
        conn.request(method, path, body, headers)
        with conn.getresponse() as response:
            if response.status != 200:
                return (response.status if 400 <= response.status <= 599 else 502), None
            data = response.read(MAX_REPLY + 1)
            if len(data) > MAX_REPLY or not isinstance(json.loads(data.decode("utf-8")), dict):
                return 502, None
            return 200, data
    except TimeoutError:
        return 504, None
    except (HTTPException, OSError, ValueError, RecursionError):
        return 502, None
    finally:
        conn.close()


class Handler(BaseHTTPRequestHandler):
    timeout = 15

    def log_message(self, *args):
        pass

    def send_error(self, code, *args, **kwargs):
        self.reply(code)

    def reply(self, status, data=None, mime="application/json"):
        if data is None:
            data = json.dumps({"status": status}).encode()
        self.send_response_only(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_GET(self):
        if self.headers.get_all("Host") != [self.server.host]:
            return self.reply(403)
        if self.path != "/":
            return self.reply(404)
        self.reply(200, self.server.page, "text/html")

    def do_POST(self):
        if (self.headers.get_all("Host") != [self.server.host]
                or self.headers.get_all("Origin") != ["http://" + self.server.host]
                or self.headers.get_all("X-Lego") != ["2.1"]):
            return self.reply(403)
        if self.path not in ROUTES:
            return self.reply(404)
        if "Transfer-Encoding" in self.headers or len(self.headers.get_all("Content-Length", [])) > 1:
            return self.reply(400)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 <= size <= MAX_REQUEST:
                return self.reply(413)
            if size and self.headers.get_content_type() != "application/json":
                return self.reply(415)
            raw = self.rfile.read(size)
            if len(raw) != size:
                return self.reply(400)
            obj = json.loads(raw.decode("utf-8")) if size else {}
            if self.path == "/ds/models":
                if obj != {}:
                    return self.reply(400)
                body = None
            else:
                body = chat_body(obj)
        except (ValueError, RecursionError):
            return self.reply(400)
        auth = self.headers.get_all("Authorization")
        if auth is None:
            key = self.server.api_key
        elif len(auth) == 1 and auth[0].startswith("Bearer "):
            key = auth[0][7:]
        else:
            return self.reply(401)
        if not re.fullmatch(r"[!-~]{1,512}", key):
            return self.reply(401)
        if not self.server.slots.acquire(blocking=False):
            return self.reply(429)
        try:
            status, result = upstream(self.path, key, body)
        finally:
            self.server.slots.release()
        self.reply(status, result)


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False

    def handle_error(self, request, client_address):
        # Never log request metadata or exception details from user or upstream data.
        pass


def make_server(port=None, page=None, *, studio=False):
    if port is None:
        port = STUDIO_PORT if studio else PORT
    if page is None:
        packaged = STUDIO_PAGE if studio else PAGE
        page = packaged if packaged.is_file() else ROOT / packaged.name
    key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
    if not re.fullmatch(r"[!-~]{1,512}", key):
        key = ""
    html = local_page(page, bool(key))
    server = LocalServer((HOST, port), Handler)
    server.host = f"{HOST}:{server.server_port}"
    server.page = html
    server.api_key = key
    server.slots = BoundedSemaphore(4)
    return server


def main():
    parser = argparse.ArgumentParser(description="技能乐高 DeepSeek 本机服务")
    parser.add_argument("--open", action="store_true", help="启动后打开默认浏览器")
    parser.add_argument("--studio", action="store_true", help="启动 V2.2 智能体版，默认使用 V2.1 DeepSeek 版")
    args = parser.parse_args()
    name, app, port = (("V2.2 · 智能体版", STUDIO_APP, STUDIO_PORT) if args.studio else
                       ("V2.1 · DeepSeek", APP, PORT))
    try:
        service = make_server(port, studio=args.studio)
    except (OSError, ValueError):
        parser.error(f"启动失败。请检查 {app} 是否完整，端口 {port} 是否被占用。")
    with service:
        # Do not forward the optional environment key to a new browser process.
        os.environ.pop("DEEPSEEK_API_KEY", None)
        url = f"http://{service.host}/"
        print(f"技能乐高 {name}  {url}\n请保持窗口开启。结束使用后按 Ctrl+C 退出。")
        if args.open:
            import webbrowser
            webbrowser.open(url)
        try:
            service.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
