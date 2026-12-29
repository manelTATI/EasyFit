import json,base64,struct,array
b=base64.b64decode(json.load(open('/mnt/project-files/easyfit/models/male.json'))['data'])
n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); o=4+n; out=b''; parts=[]
for p in h['parts']:
    pos=b[o+p['pos']:o+p['pos']+p['nv']*6]; idx=b[o+p['idx']:o+p['idx']+p['ni']*2]; grp=b[o+p['grp']:o+p['grp']+p['nv']]; ao=b[o+p['ao']:o+p['ao']+p['nv']]
    if p is h['parts'][0]:
        P=array.array('h',pos); I=array.array('H',idx); S=16000
        def keep(v):
            x,y=abs(P[v*3])/S,P[v*3+1]/S
            return (y>1.45 and (x<0.07 or y>1.52)) or (x>0.2 and y<0.9) or y<0.095
        tri=[I[k:k+3] for k in range(0,len(I),3)]; tri=[t for t in tri if all(keep(v) for v in t)]
        ids=sorted({v for t in tri for v in t}); m={v:i for i,v in enumerate(ids)}
        pos=array.array('h',[P[v*3+c] for v in ids for c in range(3)]).tobytes(); idx=array.array('H',[m[v] for t in tri for v in t]).tobytes(); grp=bytes([h['groups'].index('other')]*len(ids)); ao=bytes(ao[v] for v in ids)
        p=dict(p,nv=len(ids),ni=len(tri)*3)
    q={'nv':p['nv'],'ni':p['ni'],'pos':len(out)}; out+=pos; q['idx']=len(out); out+=idx; q['grp']=len(out); out+=grp; q['ao']=len(out); out+=ao
    if len(out)%2: out+=b'\0'
    parts.append(q)
head=json.dumps({'groups':h['groups'],'scale':16000,'top':h['rig']['top'],'parts':parts},separators=(',',':')).encode()
while (4+len(head))%4: head+=b' '
d=struct.pack('<I',len(head))+head+out
open('/home/user/easyfit-app/vendor/body.bin','wb').write(d); import gzip; print(len(d),len(gzip.compress(d)))
