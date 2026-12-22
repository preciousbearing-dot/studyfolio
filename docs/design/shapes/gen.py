import json,math,html
R='project/'
L=dict(paper='#fcfbf7',ink='#1f2b57',line='#9cc6da',mar='#d98c99',fg='#1C2622',mute='#5B6661',card='#FFFDF8',kb='#EAE2D2',key='#FFFDF8',alt='#E1D1B7',pri='#153C32',onp='#F6F1E7',br='#A9803A',brt='#7A5A22',rule='#DDD3C1',sh='0 10px 30px -8px rgba(20,30,25,.38)')
D=dict(paper='#16211D',ink='#DCE3F5',line='#2F4A52',mar='#8A4E58',fg='#EEE8DC',mute='#A3ADA7',card='#13261F',kb='#0C1A16',key='#1C3029',alt='#2A4137',pri='#D3B47A',onp='#0C1A16',br='#D3B47A',brt='#D3B47A',rule='#24392F',sh='0 10px 30px -8px rgba(0,0,0,.7)')
FONT='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&amp;family=Kalam:wght@400;700&amp;family=Playfair+Display:wght@600&amp;display=swap">'
UI="font-family:Inter,system-ui,sans-serif"; HW="font-family:Kalam,cursive"
def ic(n,s=22,c='currentColor'):
    p={'tri':'<path d="M4 19 11 5l9 14z"/>','sheet':'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>','calc':'<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>','table':'<path d="M9 4v16M4 9h16M4 14.5h16"/>','more':'<path d="M6 12h.01M12 12h.01M18 12h.01"/>','x':'<path d="M6 6l12 12M18 6 6 18"/>','down':'<path d="m6 9 6 6 6-6"/>','undo':'<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"/>','redo':'<path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3"/>','menu':'<path d="M4 7h16M4 12h16M4 17h16"/>','ruler':'<path d="m3 16 13-13 5 5L8 21z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2"/>','comp':'<path d="M12 5 6 20M12 5l6 15M8.5 14.5c2 1.500 5 1.500 7 0"/><circle cx="12" cy="4" r="1.500"/>','book':'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h4"/>','q':'<path d="M9 9a3 3 0 1 1 4 2.800c-.700.300-1 .800-1 1.700M12 17h.01"/><circle cx="12" cy="12" r="9"/>','clock':'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>','chat':'<path d="M4 5h16v11H11l-5 4v-4H4z"/>','num':'<path d="M4 5h16v14H4zM4 10h16M10 5v14M15 5v14"/>','pen':'<path d="M4 20l1-4L16 5l3 3L8 19z"/>','circ':'<circle cx="12" cy="12" r="8"/><path d="M12 12h.01"/>','rect':'<rect x="4" y="7" width="16" height="10"/>','ang':'<path d="M19 19H5L16 6M10 19a5 5 0 0 0-1.800-4"/>','right':'<path d="M5 5v14h14zM5 15h4v4"/>','iso':'<path d="M12 4 6 20h12zM7.500 11.500l2 .800M16.500 11.500l-2 .800"/>','north':'<path d="M7 20V4M4 7l3-3 3 3M7 13l11-6"/>','elev':'<path d="M4 19h15V5zM9 19a6 6 0 0 0-1.500-3.500"/>','poly':'<path d="m12 4 8 6-3 9H7l-3-9z"/>','para':'<path d="M8 7h13l-5 10H3z"/>','graph':'<path d="M5 3v16h16M5 15c5 0 6-9 14-10"/>','venn':'<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>','nl':'<path d="M3 12h18M7 9v6M12 9v6M17 9v6"/>','chev':'<path d="m9 6 6 6-6 6"/>','back':'<path d="m15 6-6 6 6 6"/>','check':'<path d="m5 12 5 5 9-10"/>','grip':'<path d="M10 6v12M14 6v12"/>','flip':'<path d="M4 12h15M14 7l5 5-5 5"/>','turn':'<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>','del':'<path d="M9 6h12v12H9l-6-6zM12.500 9.500l5 5M17.500 9.500l-5 5"/>','copy':'<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>'}[n]
    w='3' if n=='more' else '1.8'
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
def paper(c,kind='ruled',top=95,m=45):
    b=f'background-color:{c["paper"]};'
    if kind=='ruled': return b+f'background-image:linear-gradient(90deg,transparent {m}px,{c["mar"]} {m}px,{c["mar"]} {m+1.5}px,transparent {m+1.5}px),linear-gradient(transparent 23px,{c["line"]} 23px);background-size:100% 100%,100% 24px;background-position:0 0,0 {top-23}px;'
    if kind=='grid': return b+f'background-image:linear-gradient({c["line"]}80 1px,transparent 1px),linear-gradient(90deg,{c["line"]}80 1px,transparent 1px);background-size:12px 12px;background-position:0 {top}px;'
    return b
def at(x,y,s,inner,w=None): return f'<div style="position:absolute;left:{x}px;top:{y}px;{"width:%spx;"%w if w else ""}{s}">{inner}</div>'
def wr(c,x,line,t,size=17,col=None,top=95,extra=''):
    'ink standing on blue line number `line` (1 = first ruled line)'
    y=top+24*(line-1)
    return f'<div style="position:absolute;left:{x}px;top:{y-size*1.28:.1f}px;line-height:{size*1.6:.1f}px;font-size:{size}px;{HW};color:{col or c["ink"]};white-space:nowrap;{extra}">{t}</div>'
def btn(label,inner,s): return f'<button aria-label="{label}" style="border:0;padding:0;cursor:pointer;display:grid;place-items:center;{s}">{inner}</button>'
BAR=[('Shapes','tri'),('Rough','sheet'),('Tables','table'),('Calculator','calc'),('More','more')]
def handle(c,y,o=1): return btn('Open the tools',f'<span style="width:5px;height:44px;border-radius:9px;background:{c["pri"]};opacity:.75;display:block"></span>',f'position:absolute;right:0;top:{y}px;width:44px;height:76px;background:transparent;justify-content:end;padding-right:4px;opacity:{o}')
def bar(c,y,on=None):
    s=''.join(f'<button style="border:0;width:58px;height:50px;border-radius:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;font-weight:500;{UI};cursor:pointer;background:{c["pri"] if n==on else "transparent"};color:{c["onp"] if n==on else c["fg"]}">{ic(i,20)}{n if n!="Calculator" else "Calculate"}</button>' for n,i in BAR)
    return f'<div style="position:absolute;right:8px;top:{y}px;padding:5px;border-radius:18px;background:{c["card"]};border:1px solid {c["rule"]};box-shadow:{c["sh"]};display:flex;flex-direction:column;gap:2px">{s}</div>'
def pill(c,n='3 / 8'): return at(300,20,f'{UI};font-size:12px;font-weight:600;color:{c["mute"]};background:{c["kb"]};border-radius:99px;padding:3px 10px;opacity:.9',n)
def keys(c,tab='Geometry',first=None,y=443,lead=None,h=337):
    rows=[first or ['sin','cos','tan','θ','π','°'],['△','∠','○','A','B','C'],['1','2','3','4','5','='],['6','7','8','9','0','.']]
    if tab=='Basic': rows=[['7','8','9','÷','a/b','√'],['4','5','6','×','x²','log'],['1','2','3','−','( )','='],['0','.','x','+','y','±']]
    al={'△','∠','○','a/b','√','x²','log','( )'}
    k=lambda t,b,g=1,fs=17:f'<button style="border:0;border-radius:8px;height:44px;flex:{g} 1 0;min-width:0;padding:0;font-size:{fs}px;{UI};color:{c["fg"]};background:{b};box-shadow:0 1px 0 rgba(0,0,0,.22);display:grid;place-items:center;cursor:pointer">{t}</button>'
    body=''.join('<div style="display:flex;gap:4px">'+''.join(k(t,c['alt'] if t in al else c['key']) for t in r)+'</div>' for r in rows)
    ar=lambda r,n:f'<svg width="13" height="13" viewBox="0 0 12 12" role="img" aria-label="{n}"><path d="M10 1v10L2 6z" fill="{c["fg"]}" transform="rotate({r} 6 6)"/></svg>'
    body+='<div style="display:flex;gap:4px">'+k(ar(0,'left'),c['alt'],.8)+k(ar(90,'up'),c['alt'],.8)+k(ar(270,'down'),c['alt'],.8)+k(ar(180,'right'),c['alt'],.8)+k('space',c['key'],1.1,14)+k(lead or 'next line',c['alt'],1.4,12)+k(ic('del',19),c['alt'],.8)+'</div>'
    tabs=''.join(f'<span style="padding:8px 10px 7px;font-size:12.5px;white-space:nowrap;{"font-weight:600;color:"+c["fg"]+";background:"+c["alt"]+";border-radius:8px 8px 0 0;border-bottom:2px solid "+c["br"] if t.startswith(tab) else "color:"+c["mute"]}">{t}</span>' for t in ['Basic','Algebra','Geometry &amp; trig','Sets &amp; stats','Calculus'])
    dots=''.join(f'<span style="width:22px;height:22px;border-radius:8px;background:{q};flex:none;{"outline:2px solid "+c["fg"]+";outline-offset:2px" if i==0 else ""}"></span>' for i,q in enumerate(['#1f2b57','#1d1d1d','#b3282d','#1a6b3f']))
    row=f'<div style="height:50px;display:flex;align-items:center;gap:9px;padding:0 8px;background:{c["card"]};border-top:1px solid {c["rule"]};color:{c["fg"]}"><span style="width:42px;height:42px;border-radius:12px;background:{c["kb"]};display:grid;place-items:center">{ic("down")}</span>{ic("undo")}{ic("redo")}{ic("pen")}{dots}<span style="font-size:16px;font-weight:600">Aa</span>{ic("menu")}</div>'
    return f'<div style="position:absolute;left:0;right:0;top:{y}px;height:{h}px;background:{c["kb"]};{UI};overflow:hidden">{row}<div style="display:flex;padding:0 5px;overflow:hidden;margin-bottom:5px">{tabs}</div><div style="display:flex;flex-direction:column;gap:5px;padding:0 5px">{body}</div></div>'
def T(x,y,t,c,fs=16,col=None,anchor='middle'): return f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-family="Kalam, cursive" font-size="{fs}" fill="{col or c["ink"]}">{t}</text>'
def ln(a,b,col,w=2,dash=''): return f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="{col}" stroke-width="{w}" stroke-linecap="round"{" stroke-dasharray=%r"%dash if dash else ""}/>'.replace("'",'"')
def arc(o,r,a,b,col,w=1.6,dash=''):
    'from screen angle a to b (degrees, y down)'
    p=lambda t:(o[0]+r*math.cos(math.radians(t)),o[1]+r*math.sin(math.radians(t))); s,e=p(a),p(b)
    return f'<path d="M{s[0]:.1f} {s[1]:.1f}A{r} {r} 0 {int(abs(b-a)>180)} {int(b>a)} {e[0]:.1f} {e[1]:.1f}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round"{f" stroke-dasharray=%s"%chr(34)+dash+chr(34) if dash else ""}/>'
def dirn(o,p): return math.degrees(math.atan2(p[1]-o[1],p[0]-o[0]))
def off(a,b,g,d):
    m=((a[0]+b[0])/2,(a[1]+b[1])/2); v=(m[0]-g[0],m[1]-g[1]); n=(-(b[1]-a[1]),b[0]-a[0]); l=math.hypot(*n); n=(n[0]/l,n[1]/l)
    if n[0]*v[0]+n[1]*v[1]<0:n=(-n[0],-n[1])
    return m[0]+n[0]*d,m[1]+n[1]*d+5
def tri(c,pts,names='ABC',sides={},angles={},sel=None,calc=(),r=20,dots=False):
    g=(sum(p[0] for p in pts)/3,sum(p[1] for p in pts)/3); s=''
    for i,k in enumerate(['01','12','20']):
        a,b=pts[int(k[0])],pts[int(k[1])]
        if sel==k: s+=ln(a,b,c['br'],9).replace('/>',' opacity=".28"/>')
        s+=ln(a,b,c['ink'],2.1)
        if k in sides:
            x,y=off(a,b,g,17 if abs(a[1]-b[1])<5 else 18+2.2*len(sides[k])); s+=T(x,y,sides[k],c,16,c['brt'] if k in calc else None)
    for i,t in angles.items():
        o=pts[i];p,q=[dirn(o,pts[j]) for j in range(3) if j!=i]
        if q<p:p,q=q,p
        if q-p>180:p,q=q,p+360
        if sel==i: s+=f'<circle cx="{o[0]:.1f}" cy="{o[1]:.1f}" r="{r+16}" fill="{c["br"]}" opacity=".2"/>'
        s+=arc(o,r,p,q,c['ink']); m=math.radians((p+q)/2)
        s+=T(o[0]+(r+15)*math.cos(m),o[1]+(r+15)*math.sin(m)+5,t,c,14,c['brt'] if i in calc else None)
    for i,p in enumerate(pts):
        l=math.hypot(p[0]-g[0],p[1]-g[1]); s+=T(p[0]+(p[0]-g[0])/l*15,p[1]+(p[1]-g[1])/l*15+5,names[i],c,17)
        if dots:s+=f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="5" fill="{c["paper"]}" stroke="{c["br"]}" stroke-width="2.2"/>'
    return s
def svg(s,label,w=360,h=780): return f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="position:absolute;left:0;top:0;pointer-events:none" role="img" aria-label="{label}">{s}</svg>'
def chip(c,t,on=False,icon=None): return f'<button style="border:1px solid {c["pri"] if on else c["rule"]};background:{c["pri"] if on else c["card"]};color:{c["onp"] if on else c["fg"]};border-radius:99px;height:44px;padding:0 14px;font-size:13px;font-weight:500;{UI};display:inline-flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer">{ic(icon,17) if icon else ""}{t}</button>'
def strip(c,y,inner): return f'<div style="position:absolute;left:12px;right:12px;top:{y}px;background:{c["card"]};border:1px solid {c["rule"]};box-shadow:{c["sh"]};border-radius:16px;padding:10px 12px;{UI};color:{c["fg"]};box-sizing:border-box">{inner}</div>'
BO={};ORD=[];NOTES={}
def board(f,title,x,y,inner,c=L,kind='ruled',w=360,h=780,script='',inter=False,bg=None):
    doc=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONT}
<style>
body{{margin:0}}
a{{color:#153C32}}a:hover{{color:#A9803A}}
</style>
</helmet>
<div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;{bg or paper(c,kind)}color:{c['fg']};{UI}">
{inner}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
{script or "renderVals() { return {}; }"}
}}
</script>
</body>
</html>
'''
    open(R+f+'.dc.html','w').write(doc); e=dict(x=x,y=y,w=w,h=h,title=title,radius=26)
    if inter:e['is_interactive']=True
    BO[f+'.dc.html']=e;ORD.append(f+'.dc.html')
def row(n,t,y,cols,sub=None):
    NOTES['r%d'%n]=dict(x=0,y=y-300,text=t,kind='title1',maxW=max(cols*440-80,1240))
    if sub: NOTES['s%d'%n]=dict(x=cols*440+20,y=y,w=380,text=sub,size='l')
c=L
work=lambda c=L:wr(c,14,1,'1.')+wr(c,54,1,'In triangle ABC, AB = 5 cm,')+wr(c,54,2,'BC = 7 cm and angle B = 60°.')+wr(c,54,3,'Find AC.')
# exact triangle: AB=5, BC=7, B=60
def T57(bx,by,s): return [(bx+5*s*math.cos(math.radians(60)),by-5*s*math.sin(math.radians(60))),(bx,by),(bx+7*s,by)]
