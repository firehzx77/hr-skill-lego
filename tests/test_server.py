"""Local smoke tests with an ephemeral service and independent browser-equivalent cookie jars."""
import concurrent.futures
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from urllib import request,error
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server


class Browser:
    def __init__(self,base):
        self.base=base
        self.http=request.build_opener(request.ProxyHandler({}),request.HTTPCookieProcessor())

    def api(self,op,expected=200,**args):
        body=json.dumps(args).encode()
        req=request.Request(self.base+"/api/"+op,body,headers={"Content-Type":"application/json","X-Lego":"2"})
        try:
            res=self.http.open(req)
        except error.HTTPError as exc:
            res=exc
        with res:
            r=json.load(res)
            assert res.status==expected,(op,res.status,r)
            return r


def data():
    return dict(doc=dict(
        roles=[dict(n='HR',h=1,d='HR',f=1,tasks=[dict(id='t1',n='任务',c='聚类',k=['技能'],w=100,b=80,l=False)])],
        boards=[dict(n='新版',h=1,id='b1',k=[])],p=100,lock=True,loss=False,log=[]),
        stats=dict(release=.5,agents=1,boards=1,risks=0))


class TeamTest(unittest.TestCase):
    def test_collaboration(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        service=server.make_server('127.0.0.1',0,Path(temp.name)/'test.sqlite')
        self.addCleanup(service.server_close)
        th=threading.Thread(target=service.serve_forever,daemon=True)
        th.start()
        self.addCleanup(service.shutdown)
        base='http://127.0.0.1:'+str(service.server_port)
        teacher,student,observer=[Browser(base) for _ in range(3)]
        if server.PAGE.exists():
            with teacher.http.open(base+'/') as res:
                self.assertIn("connect-src 'self'",res.read().decode())
        with self.assertRaises(error.HTTPError) as exc:
            teacher.http.open(base+'/server.py')
        self.assertEqual(exc.exception.code,404)
        student.api('create',401,name='x',**data())
        for actor,name in zip((teacher,student,observer),('讲师','学员','旁观')):
            actor.api('register',name=name,password='example-pass')
        pid=teacher.api('create',name='项目一',**data())['id']
        # Service ignores manually edited summary fields.
        metrics=teacher.api('home')['projects'][0]['stats']
        self.assertEqual(metrics['release'],1)
        self.assertEqual(metrics['tasks'],1)
        self.assertEqual(metrics['agents'],0)
        student.api('read',403,id=pid)
        teacher.api('grant',id=pid,name='学员',role='viewer')
        self.assertEqual(student.api('read',id=pid)['doc'],data()['doc'])
        student.api('write',403,id=pid,rev=1,**data())
        teacher.api('grant',id=pid,name='学员',role='editor')
        def update(actor):
            try:
                actor.api('write',id=pid,rev=1,**data())
                return 200
            except AssertionError as e:
                return e.args[0][1]
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(update,[teacher,student])),[200,409])
        self.assertEqual(teacher.api('read',id=pid,rev=1)['latest'],2)
        self.assertTrue(teacher.api('details',id=pid)['events'])
        teacher.api('grant',id=pid,name='学员',role='remove')
        student.api('details',403,id=pid)
        rid=teacher.api('class',name='第一课',groups=2,**data())['id']
        a,b=teacher.api('home')['projects'][:2]
        aid=a['id']
        try:
            import reportlab
        except ImportError:
            pass
        else:
            qr=teacher.api('qr',id=aid,base=base)['matrix']
            self.assertGreater(len(qr),20)
            try:
                import cv2,numpy as np
            except ImportError:
                pass
            else:
                image=np.pad(255*(1-np.array(qr,dtype=np.uint8)),4,constant_values=255)
                decoded=cv2.QRCodeDetector().detectAndDecode(image.repeat(10,0).repeat(10,1))[0]
                self.assertEqual(decoded,base+'/#join='+a['invite'])
        teacher.api('assign',id=b['id'],rev=1,**data())
        self.assertEqual(teacher.api('read',id=b['id'])['latest'],2)
        student.api('join',code=a['invite'])
        student.api('assign',403,id=aid,rev=1,**data())
        student.api('join',409,code=b['invite'])
        student.api('read',403,id=b['id'])
        self.assertIsNone(student.api('home')['projects'][0]['invite'])
        student.api('write',409,id=aid,rev=1,**data())
        student.api('phase',403,room=rid,phase='共创',minutes=1)
        teacher.api('phase',room=rid,phase='共创',minutes=1)
        student.api('write',id=aid,rev=1,submit=True,**data())
        student.api('write',409,id=aid,rev=2,**data())
        teacher.api('return',id=aid)
        student.api('write',id=aid,rev=2,**data())
        teacher.api('phase',room=rid,phase='结束')
        observer.api('join',404,code=b['invite'])
        student.api('write',409,id=aid,rev=3,**data())
        student.api('logout')
        student.api('read',401,id=aid)
        student.api('login',401,name='学员',password='incorrect')
        student.api('login',name='学员',password='example-pass')
        self.assertEqual(student.api('read',id=aid)['latest'],3)


if __name__=='__main__':
    unittest.main()
