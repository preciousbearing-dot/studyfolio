import json,random,gen
from gen import *
import os; os.makedirs('project',exist_ok=True); gen.R='project/'
geo=open('geo.js').read(); drw=open('draw.js').read()
IF=lambda k,h,p='true':f'<sc-if value="{{{{ {k} }}}}" hint-placeholder-val="{{{{ {p} }}}}">{h}</sc-if>'
FOR=lambda l,a,h,n=2:f'<sc-for list="{{{{ {l} }}}}" as="{a}" hint-placeholder-count="{n}">{h}</sc-for>'
KEYS=['sin','cos','tan','θ','π','°','△','∠','○','A','B','C','1','2','3','4','5','=','6','7','8','9','0','.','left','up','down','right','space','next','⌫']
SAY={'△':'Triangle. Hold for other kinds','∠':'Angle','○':'Circle','⌫':'Delete','left':'Part before','right':'Next part','up':'Up','down':'Down','next':'Next part','θ':'theta','π':'pi','°':'degrees','=':'equals','.':'point'}
def figure(c,top=0,h=780):
    P='stroke-linecap="round" fill="none"'
    return f'''<svg width="360" height="{h}" viewBox="0 0 360 {h}" style="position:absolute;left:0;top:0;touch-action:none" role="img" aria-label="The figure" onClick="{{{{ bg }}}}">'''\
     +FOR('circ','o',f'<circle cx="{{{{ o.x }}}}" cy="{{{{ o.y }}}}" r="{{{{ o.r }}}}" fill="{{{{ o.f }}}}" fill-opacity=".2" stroke="{{{{ o.s }}}}" stroke-width="2.1" stroke-dasharray="{{{{ o.d }}}}"/>',1)\
     +FOR('boxes','b',f'<rect x="{{{{ b.x }}}}" y="{{{{ b.y }}}}" width="{{{{ b.w }}}}" height="{{{{ b.h }}}}" rx="7" fill="{c["br"]}" fill-opacity=".16" stroke="{c["br"]}" stroke-width="1.6"/>',1)\
     +FOR('lines','l',f'<line x1="{{{{ l.x1 }}}}" y1="{{{{ l.y1 }}}}" x2="{{{{ l.x2 }}}}" y2="{{{{ l.y2 }}}}" stroke="{{{{ l.c }}}}" stroke-width="{{{{ l.w }}}}" stroke-opacity="{{{{ l.o }}}}" stroke-dasharray="{{{{ l.d }}}}" stroke-linecap="round"/>',3)\
     +FOR('arcs','a',f'<path d="{{{{ a.d }}}}" stroke="{c["ink"]}" stroke-width="1.6" {P}/>',1)\
     +FOR('labs','t','<text x="{{ t.x }}" y="{{ t.y }}" text-anchor="middle" font-family="Kalam, cursive" font-size="{{ t.z }}" fill="{{ t.c }}">{{ t.t }}</text>',4)\
     +FOR('hits','l','<line x1="{{ l.x1 }}" y1="{{ l.y1 }}" x2="{{ l.x2 }}" y2="{{ l.y2 }}" stroke="#000" stroke-opacity="0" stroke-width="34" style="cursor:pointer" onClick="{{ l.tap }}"/>',3)\
     +FOR('hands','p',f'<g onPointerDown="{{{{ p.down }}}}" onPointerMove="{{{{ p.move }}}}" onPointerUp="{{{{ p.up }}}}" onPointerCancel="{{{{ p.up }}}}" onClick="{{{{ p.tap }}}}" style="cursor:grab;touch-action:none"><circle cx="{{{{ p.x }}}}" cy="{{{{ p.y }}}}" r="22" fill="#000" fill-opacity="0"/><circle cx="{{{{ p.x }}}}" cy="{{{{ p.y }}}}" r="4.200" fill="{c["paper"]}" stroke="{c["br"]}" stroke-width="2"/></g>',3)+'</svg>'
def b(label,act,inner,s): return f'<button aria-label="{label}" onClick="{{{{ {act} }}}}" style="border:0;cursor:pointer;{UI};{s}">{inner}</button>'
CH={'l':'<path d="m14.500 6-6 6 6 6"/>','r':'<path d="m9.500 6 6 6-6 6"/>','x':'<path d="M7 7l10 10M17 7 7 17"/>'}
I=lambda p,s=20,w=2:f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
def slip(c,y,keyed=True):
    'the one line that talks: which part, what is still needed. It stands on top of the keys, never on the figure'
    pill=lambda t,a,main=False:b(t,a,t,f'height:44px;padding:0 13px;border-radius:12px;font-size:13px;font-weight:600;white-space:nowrap;background:{c["pri"] if main else c["kb"]};color:{c["onp"] if main else c["fg"]}')
    arrow=lambda l,a,d:b(l,a,I(CH[d]),f'width:40px;height:44px;border-radius:12px;background:transparent;color:{c["fg"]};display:grid;place-items:center;padding:0')
    nav=(IF('editing',arrow('The part before','prev','l')+arrow('The next part','next','r'))) if keyed else ''
    return IF('any',f'<div style="position:absolute;left:0;right:0;top:{y}px;height:56px;display:flex;align-items:center;gap:4px;padding:0 6px 0 14px;background:{c["card"]};border-top:1px solid {c["rule"]};{UI};color:{c["fg"]}"><div role="status" style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600;white-space:nowrap">{{{{ title }}}}</div><div style="font-size:12px;line-height:15px;color:{{{{ tone }}}}">{{{{ msg }}}}</div></div>'
      +IF('units',b('Change the unit','turnUnit','{{ unit }}',f'height:44px;min-width:44px;border-radius:12px;font-size:13px;font-weight:600;background:{c["kb"]};color:{c["fg"]}'),'false')+IF('isTwo',pill('Show the other','other',True),'false')+IF('resting',IF('full',pill('{{ restWord }}','toRest'),'false'))+nav+'</div>')
def pad(c,y=443,h=337):
    rows=[KEYS[0:6],KEYS[6:12],KEYS[12:18],KEYS[18:24]]; alt={'△','∠','○'}
    def k(t,inner,g=1,fs=17,bgc=None):
        ev='onPointerDown="{{ triDown }}" onPointerUp="{{ triUp }}"' if t=='△' else f'onClick="{{{{ k{KEYS.index(t)} }}}}"'
        dot=f'<span style="position:absolute;right:5px;top:5px;width:5px;height:5px;border-top:1.500px solid {c["mute"]};border-right:1.500px solid {c["mute"]}"></span>' if t in alt else ''
        return f'<button aria-label="{SAY.get(t,t)}" {ev} style="position:relative;border:0;border-radius:8px;height:44px;flex:{g} 1 0;min-width:0;padding:0;font-size:{fs}px;{UI};color:{c["fg"]};background:{bgc or (c["alt"] if t in alt else c["key"])};box-shadow:0 1px 0 rgba(0,0,0,.22);display:grid;place-items:center;cursor:pointer;touch-action:manipulation">{inner}{dot}</button>'
    sh={'△':'<path d="M4 18.500 10.500 5.500 20 18.500z"/>','∠':'<path d="M18 6 5 18.500h15"/>','○':'<circle cx="12" cy="12" r="7.500"/>'}
    body=''.join('<div style="display:flex;gap:4px">'+''.join(k(t,I(sh[t],22,1.9) if t in sh else t) for t in r)+'</div>' for r in rows)
    ar=lambda r:f'<svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true"><path d="M10 1v10L2 6z" fill="{c["fg"]}" transform="rotate({r} 6 6)"/></svg>'
    A=c['alt']; body+='<div style="display:flex;gap:4px">'+k('left',ar(0),.8,17,A)+k('up',ar(90),.8,17,A)+k('down',ar(270),.8,17,A)+k('right',ar(180),.8,17,A)+k('space','space',1.1,14)+k('next','{{ nextWord }}',1.4,12,A)+k('⌫',ic('del',19),.8,17,A)+'</div>'
    tabs=''.join(f'<span style="padding:8px 10px 7px;font-size:12.5px;white-space:nowrap;{"font-weight:600;color:"+c["fg"]+";background:"+A+";border-radius:8px 8px 0 0;border-bottom:2px solid "+c["br"] if t.startswith("Geo") else "color:"+c["mute"]}">{t}</span>' for t in ['Basic','Algebra','Geometry &amp; trig','Sets &amp; stats','Calculus'])
    base=keys(c,'Geometry',y=y,h=h); i=base.index('<div style="display:flex;padding:0 5px'); row=base[:i]
    pop=IF('pop',f'<button aria-label="Close" onClick="{{{{ shut }}}}" style="position:absolute;inset:0;border:0;background:transparent"></button><div role="menu" aria-label="Kinds of triangle" style="position:absolute;left:5px;top:{y-24}px;display:flex;gap:4px;padding:6px;border-radius:16px;background:{c["card"]};border:1px solid {c["rule"]};box-shadow:{c["sh"]}">'
       +''.join(b(n,'make_'+m,I(p,30,1.5)+n,f'width:80px;height:72px;border-radius:11px;background:{c["kb"] if m=="any" else "transparent"};color:{c["fg"]};font-size:11.5px;font-weight:500;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:0') for m,n,p in (('any','Any','<path d="M4 18.500 9 6l11 12.500z"/>'),('right','Right-angled','<path d="M5 5v13.500h14.500zM5 14.500h4v4"/>'),('iso','Isosceles','<path d="M6 19 12 4.500 18 19zM7.500 11.200l2.600 1M16.500 11.200l-2.600 1"/>'),('equi','Equilateral','<path d="M4 18.500 12 4.800l8 13.700zM6.600 11l2.600 1.500M17.400 11l-2.600 1.500M12 17v3"/>')))+'</div>','false')
    return row+f'<div style="display:flex;padding:0 5px;overflow:hidden;margin-bottom:5px">{tabs}</div><div style="display:flex;flex-direction:column;gap:5px;padding:0 5px">{body}</div></div>'+pop
def live(kind='',v={},sel='',c=L,base=343,high=140,desc=False,text='',unit='cm'):
    col=dict(ink=c['ink'],br=c['br'],brt=c['brt'],mute=c['mute'],bad='#B3282D' if c is L else '#FF9A9A')
    s=geo
    for a,q in (('@UNIT@',unit),('@KIND@',kind),('@V@',json.dumps(v)),('@SEL@',sel),('@COL@',json.dumps(col)),('@DESC@',str(desc).lower()),('@TEXT@',text),('@BASE@',str(base)),('@HIGH@',str(high)),('@KEYS@',json.dumps(KEYS,ensure_ascii=False))): s=s.replace(a,q)
    # colours of the loop items, and taps that do not also count as a tap on the page
    return s.replace("return out;\n}\ndrag","for (const o of out.circ) { o.s = o.f ? 'none' : C.ink; o.f = o.f || 'none'; } for (const h of out.hits) h.tap = ev => { ev.stopPropagation(); h.pick(); };\nreturn out;\n}\ndrag")
def q(c,n,*lines): return wr(c,14,1,n)+''.join(wr(c,54,i+1,t,16) for i,t in enumerate(lines))
def geoB(f,title,x,y,text,c=L,**k):
    board(f,title,x,y,text+pill(c)+figure(c,h=387)+slip(c,387)+pad(c),c=c,script=live(c=c,**k),inter=True)
row(1,'Type it',0,4,'Everything here works: press the keys, tap a side or an angle, drag a corner.\n\nOne press on △ and the shape stands on the line, first side lit. A number goes to the lit part, next part goes round it. The whole shape is drawn again, to scale, at every key. No window, no Create button.\n\nHold △ for the four kinds.')
geoB('Main','One press on △ (try it)',0,0,q(L,'1.','In triangle ABC, AB = 5 cm,','BC = 7 cm, angle B = 60°. Find AC.'),kind='any',v={'AB':'5','B':'60'},sel='BC')
geoB('Right','Right-angled: starts at the two short sides (try it)',440,0,q(L,'2.','A ladder stands 4 m up a wall,','its foot 3 m away. How long is it?'),kind='right',v={'AB':'4'},sel='BC',unit='m')
geoB('Circle','Circle and angle: ○ and ∠ (try it)',880,0,q(L,'3.','Draw a circle, centre O,','radius 4.5 cm.'),kind='circle',v={'r':'4.5'},sel='r')
geoB('Night','The same at night (try it)',1320,0,q(D,'1.','In triangle ABC, AB = 5 cm,','BC = 7 cm, angle B = 60°. Find AC.'),c=D,kind='any',v={'AB':'5','B':'60','BC':'7'})
row(2,'When the numbers do not fit',1220,4,'The line over the keys always says what is missing or wrong, in one sentence. What he typed is never thrown away.\n\nDashed means: not known yet. Brown with ≈ means: worked out by the app, and only when he asks.\n\nAll four work: change a number and watch.')
Y=1220
geoB('Little','Too little: dashed (drag a corner)',0,Y,q(L,'4.','In triangle ABC, AB = 5 cm.'),kind='any',v={'AB':'5'})
geoB('Cannot','It cannot exist',440,Y,q(L,'5.','AB = 2 cm, BC = 8 cm, AC = 3 cm'),kind='any',v={'AB':'2','BC':'8','CA':'3'})
geoB('Two','Two triangles fit',880,Y,q(L,'6.','AC = 5 cm, AB = 7 cm,','angle B = 40°. Draw the triangle.'),kind='any',v={'AB':'7','CA':'5','B':'40'})
geoB('Clash','Too much: which value disagrees',1320,Y,q(L,'7.','AB = 5, BC = 7, AC = 9, angle B = 60°'),kind='any',v={'AB':'5','B':'60','BC':'7','CA':'9'})
# describe it
Y=2440; c=L
row(3,'Describe it, mark it, set it',Y,4,'Describe it: write the question’s own words and the figure follows. It works offline, with a small fixed language.\n\nTap a part for its marks: equal, parallel, right angle, a letter instead of a number.\n\nHold Shapes in the toolbar for its settings, as you asked for every tool.')
inp=f'<input aria-label="Describe the shape" value="{{{{ text }}}}" onInput="{{{{ typeText }}}}" spellcheck="false" style="position:absolute;left:46px;top:{95-24-2}px;width:306px;height:44px;border:0;border-radius:8px;outline-offset:0;background:{c["br"]}1f;box-shadow:inset 0 -2px 0 {c["br"]};padding:0 8px;box-sizing:border-box;font-size:15px;{HW};color:{c["ink"]}">'
board('Describe','Describe it (try it: change the words)',0,Y,wr(c,14,1,'8.')+pill(c)+figure(c,h=560)+inp+slip(c,560,False)+at(0,616,f'{UI};font-size:13px;line-height:22px;color:{c["mute"]};background:{c["card"]};width:360px;height:164px;padding:14px 14px;box-sizing:border-box;border-top:1px solid {c["rule"]}','Try: <b style="font-weight:600">right-angled triangle, AB = 4, BC = 3</b><br>or: <b style="font-weight:600">circle, radius 6</b><br>or: <b style="font-weight:600">triangle ABC, AB = 5, ∠B = 50, ∠C = 70</b>'),script=live(base=487,high=250,desc=True,text='triangle ABC, AB = 5, BC = 7, ∠B = 60°'),inter=True)
pts=[(125,167),(90,335),(305,335)]
MK=[('Value','<path d="M5 8h14M5 14h9"/>'),('Letter','<path d="m7 7 10 10M17 7 7 17"/>'),('Equal','<path d="M4 17 20 7M10.500 9.500l3 5"/>'),('Parallel','<path d="M4 9h16M4 16h16M11 6.500 13.500 9 11 11.500M11 13.500 13.500 16 11 18.500"/>'),('Midpoint','<path d="M4 16 20 8"/><circle cx="12" cy="12" r="2.200"/>'),('Delete','<path d="M5 7h14M7 7l1 13h8l1-13M10 7V4h4v3"/>')]
tick=lambda a,b:(lambda m,l:ln((m[0]-(b[1]-a[1])/l*6,m[1]+(b[0]-a[0])/l*6),(m[0]+(b[1]-a[1])/l*6,m[1]-(b[0]-a[0])/l*6),L['ink'],1.8))(((a[0]+b[0])/2,(a[1]+b[1])/2),math.hypot(b[0]-a[0],b[1]-a[1]))
marks=svg(ln(pts[0],pts[2],c['br'],10).replace('/>',' opacity=".28"/>')+tri(c,pts,sides={'01':'5 cm'},angles={1:'x'},dots=True)+tick(pts[0],pts[2]),'Triangle with the side AC chosen')
bar_=f'<div role="toolbar" aria-label="Side AC" style="position:absolute;left:16px;top:215px;display:flex;padding:4px;border-radius:15px;background:{c["card"]};border:1px solid {c["rule"]};box-shadow:{c["sh"]}">'+''.join(f'<button style="border:0;width:53px;height:52px;border-radius:11px;background:{c["pri"] if n=="Equal" else "transparent"};color:{"#B3282D" if n=="Delete" else c["onp"] if n=="Equal" else c["fg"]};font-size:10.5px;font-weight:500;{UI};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0;cursor:pointer">{I(p,20,1.8)}{n}</button>' for n,p in MK)+'</div>'
board('Marks','Tap a part twice: its marks',440,Y,q(c,'9.','Triangle ABC has AB = 5 cm.')+pill(c)+marks+bar_.replace('top:215px','top:365px')+f'<div style="position:absolute;left:0;right:0;top:443px;height:337px"></div>',inter=False)
# magnifier
g2=[(150,215),(90,383),(305,383)]
lp=lambda: f'<circle cx="190" cy="108" r="46" fill="{c["paper"]}" stroke="{c["br"]}" stroke-width="2.500"/><g clip-path="url(#m)"><g transform="translate(190 108) scale(2) translate(-150 -215)">'+tri(c,g2,sides={},angles={},dots=True)+'</g></g>'
board('Loupe','Dragging a corner: the point stays in sight',880,Y,svg('<defs><clipPath id="m"><circle cx="190" cy="108" r="44"/></clipPath></defs>'+tri(c,g2,sides={'12':'7 cm'},dots=True)+f'<circle cx="150" cy="215" r="30" fill="{c["br"]}" opacity=".22"/>'+lp(),'A corner being dragged, with a magnified ring above the finger')+pill(c)+strip(c,440,f'<div style="font-size:14px;font-weight:600">Triangle ABC</div><div style="font-size:12.5px;color:{c["mute"]};margin-top:3px">BC stays 7 cm. Only what you have not given changes.</div>'))
# settings
opt=lambda t,o,on:f'<div role="group" aria-label="{t}" style="padding:11px 0 12px;border-top:1px solid {c["rule"]}"><div style="font-size:14px;font-weight:600;margin-bottom:8px">{t}</div><div style="display:flex;flex-wrap:wrap;gap:7px">'+''.join(chip(c,n,n==on) for n in o)+'</div></div>'
board('Settings','Shapes held in the toolbar: its settings',1320,Y,q(c,'1.','In triangle ABC, AB = 5 cm,')+f'<div style="position:absolute;inset:0;background:rgba(16,28,23,.38)"></div><div role="dialog" aria-label="Shapes" style="position:absolute;left:0;right:0;bottom:0;border-radius:24px 24px 0 0;background:{c["card"]};padding:20px 18px 26px;{UI};color:{c["fg"]}"><div style="font-family:Playfair Display,serif;font-weight:600;font-size:18px;margin-bottom:12px">Shapes</div>'
 +opt('Drawing',['True scale','Free sketch'],'True scale')+opt('Unit to start with',['None','mm','cm','m','km'],'cm')+opt('Size on the page',['Small','Medium','Large'],'Medium')+opt('Corner names',['A B C','P Q R','X Y Z'],'A B C')+opt('Finger drawing',['Tidy it','Keep mine'],'Tidy it')+'</div>')
# finger
Y=3660
row(4,'Draw it with a finger',Y,2,'Really draw on it. A clear shape is tidied the moment the finger lifts; a scribble is left alone.\n\nKeep mine brings back the exact strokes. No value is ever invented.\n\nThis is the second shapes release, after the keyboard one.')
random.seed(4)
def rough_tri(p):
    o=[]
    for a,b_ in zip(p,p[1:]+p[:1]):
        o+=[[round(a[0]+(b_[0]-a[0])*i/14+random.uniform(-4.5,4.5),1),round(a[1]+(b_[1]-a[1])*i/14+random.uniform(-4.5,4.5),1)] for i in range(14)]
    return o
T0=[[108,190],[78,350],[250,352]]
def drawB(f,title,x,c,done):
    fig=f'<svg width="360" height="660" viewBox="0 0 360 660" style="position:absolute;left:0;top:56px;touch-action:none;cursor:crosshair" role="img" aria-label="Draw here" onPointerDown="{{{{ down }}}}" onPointerMove="{{{{ move }}}}" onPointerUp="{{{{ up }}}}" onPointerCancel="{{{{ up }}}}"><rect width="360" height="660" fill="#000" fill-opacity="0"/>'\
     +FOR('raws','r',f'<path d="{{{{ r.d }}}}" fill="none" stroke="{c["ink"]}" stroke-opacity="{{{{ r.o }}}}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',1)+FOR('circ','o',f'<circle cx="{{{{ o.x }}}}" cy="{{{{ o.y }}}}" r="{{{{ o.r }}}}" fill="none" stroke="{c["ink"]}" stroke-width="2.100"/>',1)+FOR('lines','l',f'<line x1="{{{{ l.x1 }}}}" y1="{{{{ l.y1 }}}}" x2="{{{{ l.x2 }}}}" y2="{{{{ l.y2 }}}}" stroke="{c["ink"]}" stroke-width="2.100" stroke-linecap="round"/>',3)+FOR('labs','t',f'<text x="{{{{ t.x }}}}" y="{{{{ t.y }}}}" text-anchor="middle" font-family="Kalam, cursive" font-size="17" fill="{c["ink"]}">{{{{ t.t }}}}</text>',3)+'</svg>'
    pb=lambda t,a,m=False:b(t,a,t,f'height:44px;padding:0 13px;border-radius:12px;font-size:13px;font-weight:600;white-space:nowrap;background:{c["pri"] if m else c["kb"]};color:{c["onp"] if m else c["fg"]}')
    top_=f'<div style="position:absolute;left:0;right:0;top:0;height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 16px;background:{c["card"]};border-bottom:1px solid {c["rule"]};{UI};color:{c["fg"]};font-size:13px"><span><b style="font-weight:600">Drawing</b> &nbsp;one finger draws, two move the page</span>'+b('Undo','undo',ic('undo',20),f'width:44px;height:44px;background:transparent;color:{c["fg"]};display:grid;place-items:center;padding:0')+'</div>'
    foot=f'<div style="position:absolute;left:0;right:0;bottom:0;height:64px;display:flex;align-items:center;gap:7px;padding:0 10px 0 16px;background:{c["card"]};border-top:1px solid {c["rule"]};{UI};color:{c["fg"]}">'+IF('tidy',f'<b style="flex:1;font-size:14px;font-weight:600">{{{{ word }}}}</b>'+pb('Keep mine','mine')+IF('two',pb('{{ otherWord }}','swap')),'true')+IF('quiet',f'<span role="status" style="flex:1;font-size:13px;color:{c["mute"]}">{{{{ say }}}}</span>','false')+'</div>'
    s=drw.replace('@DONE@',done).replace('@COL@',json.dumps(dict(ink=c['ink'])))
    board(f,title,x,Y,fig+top_+foot,c=c,script=s,inter=True)
drawB('Finger','Draw here (try it)',0,L,'')
drawB('Tidied','What it does with a rough triangle (try it)',440,L,'{ raw: '+json.dumps(rough_tri(T0))+', of: [{ k: "tri", p: '+json.dumps(T0)+' }, { k: "circle", c: [160, 288], R: 84 }], at: 0 }')
json.dump(dict(v=3,createdOnFiles=dict(v=1,at='2026-12-22T19:00:00Z'),title='StudyFolio shapes',launch=dict(view='canvas'),pages=[],boards=BO,order=ORD,notes=NOTES,designSystems=[]),open(gen.R+'canvas.json','w'),ensure_ascii=False,indent=1)
print(len(ORD),'boards')
