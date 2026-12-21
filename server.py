"""Local collaboration service. No public Internet deployment is assumed.

All API calls use POST /api/{operation}, application/json, session cookies and
X-Lego: 2. Login with {"name": "...", "password": "..."} at /api/login.
/api/home lists permitted projects, /api/read {id,rev?} returns a snapshot.
/api/write {id,rev,doc} checks ACL and the latest revision before writing.
The service derives classroom summary metrics from the submitted snapshot.
HTTP 409 means read the latest revision and resolve the conflict manually.
Call /api/logout when done. See tests/test_server.py for full Python examples.
"""
import argparse
import hashlib
import hmac
import ipaddress
import json
import math
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import secrets
import sqlite3
import ssl
import time

ROOT = Path(__file__).resolve().parent
PAGE = ROOT / "dist" / "技能乐高_V2.0.html"
SCHEMA = """
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS user(name TEXT PRIMARY KEY, salt BLOB, digest BLOB);
CREATE TABLE IF NOT EXISTS session(token TEXT PRIMARY KEY, who TEXT, expires REAL);
CREATE TABLE IF NOT EXISTS room(id INTEGER PRIMARY KEY, name TEXT, teacher TEXT,
 phase TEXT, deadline INTEGER);
CREATE TABLE IF NOT EXISTS project(id INTEGER PRIMARY KEY, name TEXT, owner TEXT,
 room INTEGER, invite TEXT UNIQUE, rev INTEGER, submitted INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS access(pid INTEGER, who TEXT, role TEXT, PRIMARY KEY(pid,who));
CREATE TABLE IF NOT EXISTS version(pid INTEGER, rev INTEGER, doc TEXT, stats TEXT,
 who TEXT, ts INTEGER, PRIMARY KEY(pid,rev));
CREATE TABLE IF NOT EXISTS audit(pid INTEGER, who TEXT, ts INTEGER, event TEXT);
CREATE INDEX IF NOT EXISTS events ON audit(pid,ts);
CREATE TABLE IF NOT EXISTS attempts(addr TEXT, ts REAL);
"""


class Bad(Exception):
    def __init__(self, message, status=400):
        self.status = status
        super().__init__(message)


def require(ok, message="参数格式不正确", status=400):
    if not ok:
        raise Bad(message, status)


def text(v, limit=60):
    require(isinstance(v, str) and 0 < len(v.strip()) <= limit and v.strip().isprintable(),
            "请填写完整的名称，检查长度及特殊字符")
    return v.strip()


def number(n, lo=1, hi=2147483647):
    require(type(n) is int and lo <= n <= hi)
    return n


def serialize(d):
    return json.dumps(d, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def snapshot(req):
    """Validate core invariants before storage. Preserve all application extensions."""
    doc = req["doc"]
    number(doc["p"], 0, 100)
    require(type(doc["lock"]) is bool and type(doc["loss"]) is bool)
    require(isinstance(doc["log"], list) and all(isinstance(v,str) for v in doc["log"]))
    require(isinstance(doc["roles"], list) and doc["roles"])
    require(isinstance(doc["boards"], list) and doc["boards"])
    ids = set()
    for b in doc["boards"]:
        require(isinstance(b["id"],str) and b["id"] and b["id"] not in ids)
        ids.add(b["id"])
        require(isinstance(b["n"], str) and isinstance(b["k"],list))
        number(b["h"])
    total = 0
    seen = set()
    for role in doc["roles"]:
        total += number(role["h"])
        number(role["f"],0,10)
        require(isinstance(role["d"], str) and isinstance(role["n"], str))
        require(isinstance(role["tasks"], list) and role["tasks"])
        weights = 0
        for t in role["tasks"]:
            require(all(isinstance(t[k], str) for k in ("id","n","c")))
            require(t["id"] and t["id"] not in seen)
            seen.add(t["id"])
            require(t.get("o") in (None,0,1,2))
            require(isinstance(t["k"],list) and type(t["l"]) is bool)
            require(not t.get("a") or t["a"] in ids)
            number(t["b"], 0, 100)
            weights += number(t["w"],1,100)
        require(weights == 100, "请先将岗位配平为 100%")
    return serialize(doc), serialize(summary(doc,total))


def summary(doc,total):
    """Match model.js, ignoring potentially stale or client-supplied totals."""
    params=doc.get("params",{})
    require(isinstance(params,dict))
    def setting(key,default,lo=0,hi=100):
        return number(params.get(key,default),lo,hi)
    p=doc["p"]
    rate=setting("adopt",100)*setting("success",100)/10000
    adjust=setting("risk",0,-10,20)-setting("tech",0,-20,20)
    full=max(0,max(55,100-p/2)+adjust)
    assist=max(0,max(35,75-p/2)+adjust)
    watch=min(1,(.15 if doc["loss"] else 0)+setting("review",0)*setting("cost",20)/10000)
    co=setting("co",40)/100
    release=risks=confirmed=tasks=0
    boards=set()
    groups={}
    for i,r in enumerate(doc["roles"]):
        for t in r["tasks"]:
            q=r["h"]*t["w"]/100
            x=0
            if p and t.get("o")!=1:
                if t.get("o")==2 or (not(t["l"] and doc["lock"]) and t["b"]>=full):
                    x=q*rate*(1-watch)
                    risks+=int(t["l"])
                elif t["b"]>=assist:
                    x=q*rate*co
            if t.get("a") and q>x:
                boards.add(t["a"])
            pool=groups.setdefault(t["c"],[set(),0])
            pool[0].add(i)
            pool[1]+=x
            release+=x
            tasks+=1
            confirmed+=int(t.get("confirmed") is True)
    agents=sum(v>=1.5-1e-9 or len(a)>=2 and v>=.8-1e-9 for a,v in groups.values())
    return dict(hc=total,p=p,release=round(release,8),agents=agents,boards=len(boards),
                risks=risks,confirmed=confirmed,tasks=tasks)


def token_hash(s):
    return hashlib.sha256(s.encode()).hexdigest()


def login(db, op, req, addr):
    name, pw = text(req["name"],32), req["password"]
    require(isinstance(pw,str) and 8 <= len(pw) <= 128, "密码长度须为 8 至 128 位")
    db.execute("DELETE FROM attempts WHERE ts<?", (time.time()-60,))
    n = db.execute("SELECT COUNT(*) FROM attempts WHERE addr=?", (addr,)).fetchone()[0]
    require(n<12, "尝试过多，稍后再试", 429)
    db.execute("INSERT INTO attempts VALUES(?,?)", (addr,time.time()))
    db.commit()
    row = db.execute("SELECT salt,digest FROM user WHERE name=?", (name,)).fetchone()
    salt = row["salt"] if row else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, 600000)
    if op=="register":
        try:
            db.execute("INSERT INTO user VALUES(?,?,?)",(name,salt,digest))
        except sqlite3.IntegrityError:
            raise Bad("该账户已注册，请登录或更换名称",409)
    else:
        require(row and hmac.compare_digest(row["digest"],digest),"账号或密码有误",401)
    token=secrets.token_urlsafe(36)
    db.execute("DELETE FROM attempts WHERE addr=? AND ts=(SELECT MAX(ts) FROM attempts WHERE addr=?)",(addr,addr))
    db.execute("DELETE FROM session WHERE expires<=?", (time.time(),))
    db.execute("INSERT INTO session VALUES(?,?,?)", (token_hash(token),name,time.time()+28800))
    return {"name":name},token


def dispatch(db, op, req, token, addr):
    if op in ("register","login"):
        return login(db,op,req,addr)
    # Serialise the revision check and insert across concurrent writers.
    if op not in ("home","details","qr"):
        db.execute("BEGIN IMMEDIATE")
    key = token_hash(token)
    session=db.execute("SELECT who FROM session WHERE token=? AND expires>?", (key,time.time())).fetchone()
    if op=="logout":
        db.execute("DELETE FROM session WHERE token=?", (key,))
        return {}, ""
    if not session and op=="home":
        return {"name":None},None
    require(session,"请重新登录",401)
    who=session[0]
    ts=int(time.time())

    def one(sql,*args):
        return db.execute(sql,args).fetchone()

    def rows(sql,*args):
        return [dict(r) for r in db.execute(sql,args)]

    def log(pid, event):
        db.execute("INSERT INTO audit VALUES(?,?,?,?)",(pid,who,ts,event))

    def store(pid,rev,payload):
        db.execute("INSERT INTO version VALUES(?,?,?,?,?,?)",(pid,rev,*payload,who,ts))
        db.execute("UPDATE project SET rev=? WHERE id=?",(rev,pid))

    def create(name,payload,rid=None):
        invite=secrets.token_hex(6).upper() if rid else None
        pid=db.execute("INSERT INTO project(name,owner,room,invite) VALUES(?,?,?,?)",
                       (name,who,rid,invite)).lastrowid
        db.execute("INSERT INTO access VALUES(?,?,?)",(pid,who,"owner"))
        store(pid,1,payload)
        log(pid,"创建 V1")
        return pid

    if op=="home":
        projects=rows("""
        SELECT p.id,p.name,p.owner,p.room,p.rev,p.submitted,a.role,
        r.name AS lesson,r.deadline,r.phase,v.stats,v.who,v.ts,
        CASE WHEN p.owner=? THEN p.invite END AS invite,
        (SELECT COUNT(*) FROM access WHERE pid=p.id) AS members
        FROM project p JOIN access a ON a.pid=p.id
        JOIN version v ON v.pid=p.id AND v.rev=p.rev
        LEFT JOIN room r ON r.id=p.room WHERE a.who=? ORDER BY p.id DESC""",who,who)
        for p in projects:
            p["stats"]=json.loads(p["stats"])
        return {"name":who,"projects":projects,"now":ts},None
    if op=="create":
        return {"id":create(text(req["name"]),snapshot(req))},None
    if op=="class":
        name=text(req["name"])
        count=number(req["groups"],1,20)
        payload=snapshot(req)
        require(count*len(payload[0].encode())<64*1024**2,"请减少组数或压缩课堂案例")
        rid=db.execute("INSERT INTO room VALUES(NULL,?,?,'准备',0)",(name,who)).lastrowid
        for i in range(1,count+1):
            create(f"第 {i} 组",payload,rid)
        return {"id":rid},None
    if op=="phase":
        rid=number(req["room"])
        require(one("SELECT 1 FROM room WHERE id=? AND teacher=?",rid,who),"仅讲师可操作",403)
        phase=req["phase"]
        require(phase in ("准备","共创","展示","结束"))
        deadline=ts+60*number(req["minutes"],1,480) if phase=="共创" else 0
        db.execute("UPDATE room SET phase=?,deadline=? WHERE id=?",(phase,deadline,rid))
        if phase=="共创":
            db.execute("UPDATE project SET submitted=0 WHERE room=?",(rid,))
        for p in rows("SELECT id FROM project WHERE room=?",rid):
            log(p["id"],"切换到"+phase)
        return {},None
    if op=="join":
        row=one("""SELECT p.id,r.id AS room FROM project p JOIN room r ON p.room=r.id
                    WHERE p.invite=? AND r.phase IN ('准备','共创')""",text(req["code"]).upper())
        require(row,"组码无效或课堂已停止接收成员",404)
        existing=one("""SELECT p.id FROM project p JOIN access a ON p.id=a.pid
                        WHERE p.room=? AND a.who=?""",row["room"],who)
        require(not existing or existing[0]==row["id"],"已在本课堂的其他组，请联系讲师",409)
        if not existing:
            db.execute("INSERT INTO access VALUES(?,?,'editor')",(row["id"],who))
            log(row["id"],"加入小组")
        return {"id":row["id"]},None

    pid=number(req["id"])
    p=one("""SELECT p.*,a.role,r.phase,r.deadline FROM project p JOIN access a ON a.pid=p.id
              LEFT JOIN room r ON r.id=p.room WHERE p.id=? AND a.who=?""",pid,who)
    require(p,"未授权访问此项目",403)
    owner=p["role"]=="owner"
    if op=="read":
        rev=number(req.get("rev",p["rev"]))
        v=one("SELECT doc FROM version WHERE pid=? AND rev=?",pid,rev)
        require(v,"版本不存在",404)
        log(pid,"读取 V"+str(rev))
        return {"doc":json.loads(v[0]),"rev":rev,"latest":p["rev"]},None
    if op=="details":
        versions=rows("SELECT rev,who,ts FROM version WHERE pid=? ORDER BY rev DESC",pid)
        members=rows("SELECT who,role FROM access WHERE pid=?",pid) if owner else []
        events=rows("SELECT who,event,ts FROM audit WHERE pid=? ORDER BY rowid DESC LIMIT 100",pid) if owner else []
        return {"versions":versions,"members":members,"events":events},None
    if op=="assign":
        require(owner and p["room"],"仅讲师可以分配案例",403)
        require(p["phase"]=="准备" and p["rev"]==number(req["rev"]),"请刷新并在课堂准备阶段分配案例",409)
        rev=p["rev"]+1
        store(pid,rev,snapshot(req))
        log(pid,f"分配课堂案例 V{rev}")
        return {"rev":rev},None
    if op=="write":
        require(p["role"] in ("owner","editor"),"仅限项目编辑者",403)
        if p["room"]:
            require(p["phase"]=="共创" and p["deadline"]>ts and not p["submitted"],
                    "请在共创时间内保存，已提交则需讲师退回",409)
        require(p["rev"]==number(req["rev"]),"版本冲突。请先将本地修改另存为快照，再打开最新版本核对。",409)
        rev=p["rev"]+1
        store(pid,rev,snapshot(req))
        submit=bool(req.get("submit") and p["room"])
        if submit:
            db.execute("UPDATE project SET submitted=1 WHERE id=?",(pid,))
        log(pid,("提交" if submit else "保存")+f" V{rev}")
        return {"rev":rev},None
    require(owner,"仅限项目所有者",403)
    if op=="grant":
        name,role=text(req["name"],32),req["role"]
        require(name!=who and role in ("editor","viewer","remove"),"请检查权限与成员名称")
        require(one("SELECT name FROM user WHERE name=?",name),"成员须先注册",404)
        if role=="remove":
            db.execute("DELETE FROM access WHERE pid=? AND who=?",(pid,name))
            if p["room"]:
                db.execute("UPDATE project SET invite=? WHERE id=?",(secrets.token_hex(6).upper(),pid))
        else:
            db.execute("INSERT OR REPLACE INTO access VALUES(?,?,?)",(pid,name,role))
        log(pid,{"editor":"授权编辑 ","viewer":"授权查看 ","remove":"移除成员 "}[role]+name)
        return {},None
    require(p["room"],"请选择课堂项目")
    if op=="return":
        db.execute("UPDATE project SET submitted=0 WHERE id=?",(pid,))
        log(pid,"退回修改")
        return {},None
    if op=="qr":
        try:
            from reportlab.graphics.barcode.qrencoder import QRCode,QRErrorCorrectLevel
        except ImportError:
            raise Bad("生成二维码需要 ReportLab，也可直接使用组码")
        url=text(req["base"],200)+"/#join="+p["invite"]
        q=QRCode(None,QRErrorCorrectLevel.M)
        q.addData(url)
        q.make()
        size=range(q.getModuleCount())
        return {"matrix":[[int(q.isDark(y,x)) for x in size] for y in size]},None
    raise Bad("操作不支持",404)


class Handler(BaseHTTPRequestHandler):
    def send_data(self,status,body,mime="application/json; charset=utf-8",cookie=None):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("X-Frame-Options","DENY")
        self.send_header("Referrer-Policy","no-referrer")
        if cookie is not None:
            age=28800 if cookie else 0
            secure="; Secure" if isinstance(self.connection,ssl.SSLSocket) else ""
            self.send_header("Set-Cookie",f"legov2={cookie}; Max-Age={age}; HttpOnly; Path=/; SameSite=Strict{secure}")
        self.end_headers()
        self.wfile.write(body)

    def check_host(self):
        host=self.headers.get("Host","").split(":")[0]
        if host=="localhost":
            return True
        try:
            return str(ipaddress.ip_address(host))==self.connection.getsockname()[0]
        except ValueError:
            return False

    def do_GET(self):
        if self.path!="/" or not self.check_host():
            return self.send_data(404,b"{}")
        if not PAGE.is_file():
            return self.send_data(503,b"Run the V2 build first.","text/plain")
        page=PAGE.read_text("utf-8").replace("connect-src 'none'","connect-src 'self'")
        self.send_data(200,page.encode(),"text/html; charset=utf-8")

    def do_POST(self):
        try:
            require(self.check_host() and self.path.startswith("/api/"),"路径无效",404)
            require(self.headers.get("X-Lego")=="2" and self.headers.get_content_type()=="application/json","不支持该请求",403)
            size=int(self.headers.get("Content-Length","0"))
            require(0<size<=8*1024**2,"单次请求请控制在 8 MB 以内",413)
            data=json.loads(self.rfile.read(size).decode())
            auth=SimpleCookie(self.headers.get("Cookie","")).get("legov2")
            db=sqlite3.connect(self.server.database,timeout=10)
            db.row_factory=sqlite3.Row
            try:
                with db:
                    result,cookie=dispatch(db,self.path[5:],data,auth.value if auth else "",self.client_address[0])
                    payload=serialize(result).encode()
            finally:
                db.close()
        except Bad as e:
            return self.send_data(e.status,serialize({"error":str(e)}).encode())
        except (ValueError,KeyError,TypeError,OverflowError,RecursionError):
            return self.send_data(400,serialize({"error":"数据格式有误，请检查项目快照"}).encode())
        except sqlite3.Error:
            return self.send_data(503,serialize({"error":"存储暂时不可用，请稍后重试"}).encode())
        self.send_data(200,payload,cookie=cookie)


def make_server(host,port,database):
    database=Path(database)
    database.parent.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(database)
    db.executescript(SCHEMA)
    db.close()
    httpd=ThreadingHTTPServer((host,port),Handler)
    httpd.database=database
    return httpd


if __name__=="__main__":
    parser=argparse.ArgumentParser(description="技能乐高 V2 私有协作服务，仅限本机或可信内网")
    parser.add_argument("--host",default="127.0.0.1")
    parser.add_argument("--port",type=int,default=8787)
    parser.add_argument("--db",default=ROOT/"data"/"lego.sqlite3")
    parser.add_argument("--cert")
    parser.add_argument("--key")
    parser.add_argument("--open",action="store_true",help="启动后打开本机地址")
    args=parser.parse_args()
    if bool(args.cert)!=bool(args.key):
        parser.error("--cert 和 --key 须同时设置")
    with make_server(args.host,args.port,args.db) as service:
        if args.cert:
            ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            ctx.load_cert_chain(args.cert,args.key)
            service.socket=ctx.wrap_socket(service.socket,server_side=True)
        elif args.host not in ("127.0.0.1","localhost"):
            print("警告：HTTP 明文传输。仅在可信隔离教学网络使用虚构案例与专用密码。")
        print(f"Skill Lego V2  {'https' if args.cert else 'http'}://{args.host}:{args.port}/  Ctrl+C to stop",flush=True)
        if args.open:
            import webbrowser
            address="127.0.0.1" if args.host=="0.0.0.0" else args.host
            webbrowser.open(f"{'https' if args.cert else 'http'}://{address}:{service.server_port}/")
        try:
            service.serve_forever()
        except KeyboardInterrupt:
            pass
