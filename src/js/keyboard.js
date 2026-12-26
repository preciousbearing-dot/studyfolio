'use strict';
/* ---------- keyboard ----------
   The StudyFolio keys (spec 5.10, KEY-01..15). Each key sends a named action to the page (js/nb2.js), so new keys need no
   engine change (KEY-13). A key with a corner mark has a hold strip: hold 300 ms (R-13), slide, lift (KEY-07, KEY-08). */
const act=(code,arg)=>{if(B2())NB2.act(code,arg)},nextLine=()=>{if(B2())NB2.nextLine()};
/* press and hold the fraction key: the three ways he writes a fraction (stacked, slanted, mixed number) */
const FRACS=[{tex:'\\tfrac{a}{b}',shape:'frac',name:'Stacked'},{tex:'{}^{a}\\!/\\!_{b}',shape:'fracs',name:'Slanted'},{tex:'n\\,{}^{a}\\!/\\!_{b}',shape:'fracm',name:'Mixed number'}].map(o=>({...o,run:()=>act('s',[o.shape,2])}));
const c=(label,l)=>({label,code:'ch',arg:l||label,run:()=>act('ch',l||label)}), s=(label,t,n)=>({label,f:1,code:'s',arg:[t,n],run:()=>act('s',[t,n])}), sym=(show,l)=>({tex:show,code:'ch',arg:l||show,run:()=>act('ch',l||show)}), fn=n=>({label:n,code:'ch',arg:'\\'+n+' ',run:()=>act('ch','\\'+n+' ')});
/* a key written by a small recipe in nb2.js (MACROS): log₂, n( ), lim, ... */
const mac=(label,name,aria)=>({label,aria,code:'ch',arg:name,run:()=>act('ch',name)});
const K=t=>katex.renderToString(t,{throwOnError:false,strict:false});
const pw=(label,p)=>({label,code:'sq',arg:p,run:()=>act('sq',p)}), sb=(label,p)=>({label,code:'sb',arg:p,run:()=>act('sb',p)});
/* a key with its hold strip: the key itself comes first in the strip */
const h=(k,more)=>({...k,pop:[k,...more]});
/* a matrix (spec MATH-16) and a mark over letters (vector, line segment, arc): structures, drawn on the key */
const mx=(name,arg,tex)=>({tex,name,aria:name,f:1,code:'s',arg:[arg,1],run:()=>act('s',[arg,1])});
const MATRIX=[mx('2 × 2','mat22','\\left(\\begin{smallmatrix}a&b\\\\c&d\\end{smallmatrix}\\right)'),mx('3 × 3','mat33','\\left(\\begin{smallmatrix}a&b&c\\\\d&e&f\\\\g&h&i\\end{smallmatrix}\\right)'),mx('Column','col2','\\left(\\begin{smallmatrix}x\\\\y\\end{smallmatrix}\\right)'),mx('Column of 3','col3','\\left(\\begin{smallmatrix}x\\\\y\\\\z\\end{smallmatrix}\\right)'),mx('Square brackets','bmat22','\\left[\\begin{smallmatrix}a&b\\\\c&d\\end{smallmatrix}\\right]'),mx('Determinant','det2','\\left|\\begin{smallmatrix}a&b\\\\c&d\\end{smallmatrix}\\right|'),mx('3 × 3 determinant','det3','\\left|\\begin{smallmatrix}a&b&c\\\\d&e&f\\\\g&h&i\\end{smallmatrix}\\right|')];
const VEC=mx('Vector','vec','\\overrightarrow{AB}'),SEG=mx('Line segment','seg','\\overline{AB}'),ARC=mx('Arc','arc','\\overset{\\frown}{AB}');
/* press and hold: the keys related to this one (marked in its corner), so most of algebra can be written from Basic */
const LETTERS=[...'xyzabcmnkpqrtuvw'].map(x=>c(x));
/* log (spec D-07, KEY-06, MATH-10): it took the place of xⁿ, which is in the x² strip */
const LOGS=[mac('log','log'),mac('log₁₀','log10'),mac('log₂','log2'),mac('logᵦ','logb','log base b'),mac('ln','ln'),mac('eˣ','ex'),mac('10ˣ','tenx')];
const PARENS=[s('( )','paren',1),s('[ ]','brk',1),s('{ }','brace',1),s('| |','abs',1)];
const GROUPS={
 x:LETTERS,
 y:[c('y'),sym('\\theta'),sym('\\pi'),sym('\\alpha'),sym('\\beta'),sym('\\lambda'),sym('\\mu'),sym('\\Delta'),fn('sin'),fn('cos'),fn('tan'),fn('log'),fn('ln')],
 '√':[s('√','sqrt',1),{label:'∛',code:'ch',arg:'cbrt',run:()=>act('ch','cbrt')},s('ⁿ√','nroot',2)],
 'x²':[pw('x²','2'),pw('x³','3'),s('xⁿ','sup',1),pw('x⁻¹','−1'),s('xₙ','sub',1),sb('x₀','0')],
 log:LOGS,
 '÷':[c('÷','\\div '),c('/'),c(':'),sym('\\%')],
 '×':[c('×','\\times '),c('·'),sym('!','!')],
 '−':[c('−','-'),c('±','\\pm '),c('∓')],
 '+':[c('+'),c('±','\\pm ')],
 '=':[c('='),sym('\\ne'),sym('\\approx'),c('≡'),sym('\\le'),sym('\\ge'),c('<'),c('>'),sym('\\Rightarrow'),sym('\\Leftrightarrow'),sym('\\therefore'),c('∵'),sym('\\propto')],
 '( )':PARENS,
 '.':[c('.'),c(','),sym('^\\circ','^{\\circ}'),sym('\\%'),sym('!','!'),sym('\\infty')],
 '±':[c('±','\\pm '),c('∓'),sym('\\infty'),sym('\\pi'),sym('^\\circ','^{\\circ}')],
 ';':[c(';'),c(':'),c(','),c('?'),c('!')]};
const grouped=k=>{const g=GROUPS[k.label||k.aria];if(g&&!k.pop)k.pop=g;return k};
const nums=a=>[...a].map(n=>c(n));
const EQ=()=>grouped(c('='));
/* shapes (spec tools.md KEYF-01): one tap stands the shape on the page. Held: its kinds, then the signs that are only writing */
const SHP=d=>`<svg class="shp" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const SHAPE_ICON={cuboid:'<path d="M3 9.500h12.500V19H3zM3 9.500 8 5h12.500l-5 4.500M20.500 5v9.500l-5 4.500"/>',cube:'<path d="M4 9h11v11H4zM4 9l5-5h11l-5 5M20 4v11l-5 5"/>',cyl:'<ellipse cx="12" cy="6" rx="6.500" ry="2.500"/><path d="M5.500 6v12c0 1.400 2.900 2.500 6.500 2.500s6.500-1.100 6.500-2.500V6"/>',cone:'<path d="M12 3 5.500 17.500c0 1.700 2.900 3 6.500 3s6.500-1.300 6.500-3zM5.500 17.500c1.500-2 11.500-2 13 0" />',sph:'<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12c0 1.700 3.800 3 8.500 3s8.500-1.300 8.500-3"/>',hemi:'<path d="M3.500 14.500a8.500 8.500 0 0 1 17 0c0 1.700-3.800 3-8.500 3s-8.500-1.300-8.500-3"/>',pyr:'<path d="M12.500 3.500 3.500 17h11.500zM12.500 3.500 21 13.500 15 17"/>',prism:'<path d="M3 19 8 9l5 10zM8 9l8.500-4L21 14.500 13 19"/>',frus:'<ellipse cx="12" cy="6.500" rx="3.800" ry="1.500"/><path d="M8.200 6.500 4.500 17.500c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3L15.800 6.500"/>',starters:'<path d="M4 4h7v7H4zM13.500 11 17 4.500l3.500 6.500z"/><circle cx="7.500" cy="17" r="3.500"/><circle cx="16.300" cy="16.300" r="2.800"/><path d="m18.400 18.400 2.600 2.600"/>',bar:'<path d="M3 20h18M5 20v-7h3.500v7M10.200 20V5h3.500v15M15.500 20v-10H19v10"/>',pie:'<circle cx="12" cy="12" r="9"/><path d="M12 12V3M12 12l7.700 4.600M12 12l-6.300 6.400"/>',hist:'<path d="M2.500 20h19M4 20v-6h5v6M9 20V5h5.500v15M14.500 20v-9h5v9"/>',cum:'<path d="M3.500 3v17.500H21M3.500 20.500C13 20.500 9.500 6 20 6"/>',nline:'<path d="M2 15h20M5 12.500v5M10 12.500v5M15 12.500v5M20 12.500v5"/><path d="M10 7.500h7M14.500 5l2.500 2.500-2.500 2.500"/><circle cx="8" cy="7.500" r="2"/>',venn:'<rect x="2.500" y="4" width="19" height="16" rx="1"/><circle cx="9.500" cy="12" r="4.600"/><circle cx="14.500" cy="12" r="4.600"/>',venn3:'<rect x="2.500" y="3" width="19" height="18" rx="1"/><circle cx="9.700" cy="10" r="4.200"/><circle cx="14.300" cy="10" r="4.200"/><circle cx="12" cy="14" r="4.200"/>',graph:'<path d="M5 3v16h16M8 6c2 14 8 14 11 0"/><path d="M5 14h2M5 9h2M10 19v-2M15 19v-2"/>',tri:'<path d="M4 18.500 9 6l11 12.500z"/>',right:'<path d="M5 5v13.500h14.500zM5 14.500h4v4"/>',iso:'<path d="M6 19 12 4.500 18 19zM7.500 11.200l2.600 1M16.500 11.200l-2.600 1"/>',equi:'<path d="M4 18.500 12 4.800l8 13.700zM6.600 11l2.600 1.500M17.400 11l-2.600 1.500M12 17v3"/>',
 penta:'<path d="m12 4 8.200 6-3.100 9.600H6.900L3.800 10z"/>',hexa:'<path d="M7.500 4.500h9l4.500 7.800-4.500 7.700h-9L3 12.300z"/>',octa:'<path d="M8.500 4h7L20 8.500v7L15.500 20h-7L4 15.500v-7z"/>',square:'<path d="M5 5h14v14H5z"/>',rhom:'<path d="M9 5h12l-6 14H3zM14.300 3.500v3M8.300 17.500v3M4.700 11l2.800 1.200M16.500 11.800l2.800 1.200"/>',kite:'<path d="m12 3 6.500 6.500L12 21.500 5.500 9.500z"/><path d="M12 3v18.500M5.500 9.500h13" stroke-width="1" stroke-dasharray="2 2"/>',trap:'<path d="M8 6h7l6 12.500H3zM11 4.500 12.800 6 11 7.500M11 17l1.800 1.500L11 20"/>',quad:'<path d="M7 5 20 8.500 16.500 19.500 3.500 16z"/>',rect:'<path d="M3.500 7h17v11h-17z"/>',para:'<path d="M8 7h13l-5 11H3z"/>',poly:'<path d="m11 3.500 6 2 3 5.500-1.500 6"/><path d="M15.500 20h.01M11 20.500h.01M6.500 18.500h.01" stroke-width="2.200"/><path d="M4 14.500 4.500 8.500 11 3.500"/>',angle:'<path d="M18 6 5 18.500h15M10.500 18.500a6 6 0 0 0-1.600-4"/>',elev:'<path d="M4 19h16V6zM9.500 19a6 6 0 0 0-1.700-3.800"/>',bear:'<path d="M6 20V4M3.500 6.500 6 4l2.500 2.500M6 20 19 10M6 12a8 8 0 0 1 6 3.200"/>',dep:'<path d="M4 6v13h16zM4 6h15M9.500 6a6 6 0 0 1-1.500 3.700" />',
 cen:'<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500 6.700 18.600M12 3.500l5.300 15.100M12 12l-5.300 6.600M12 12l5.300 6.600"/>',same:'<circle cx="12" cy="12" r="8.500"/><path d="M5 16.700 8 4.500l11 12.200M5 16.700 16 4.500l3 12.200"/>',semi:'<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17L9 4.100z"/>',cyc:'<circle cx="12" cy="12" r="8.500"/><path d="M5.500 17.500 6.500 5.500 17 5l3 9.800z"/>',alt:'<circle cx="12" cy="11" r="8"/><path d="M3 19h18M12 19 5.500 6.500 19 7z"/>',tans:'<circle cx="15" cy="12" r="6"/><path d="M1.500 12 12.300 6.600M1.500 12l10.800 5.400"/>',sect:'<path d="M12 20 4.500 8a14 14 0 0 1 15 0z"/>',circle:'<circle cx="12" cy="12" r="8"/><path d="M12 12h8"/>',diam:'<circle cx="12" cy="12" r="8"/><path d="M4 12h16"/>',chord:'<circle cx="12" cy="12" r="8"/><path d="M5.500 16.700h13M12 11.900v.1"/>',tang:'<circle cx="9.500" cy="14" r="6.500"/><path d="M3 4.500 21 8.500M9.500 14l1.400-7"/>',words:'<path d="M4 6h16M4 11h16M4 16h9"/>',line:'<path d="M5 17.500 19 6.500"/><circle cx="5" cy="17.500" r="1.300"/><circle cx="19" cy="6.500" r="1.300"/>',draw:'<path d="M4 17c2-8 5-11 7-9s-3 8 0 9 4-4 6-4 1 3 3 3"/>'};
/* drawing with a finger (drawing.js) */
const DRAWIT={html:SHP(SHAPE_ICON.draw),name:'Draw it with a finger',run:()=>NB2.draw()};
const shape=(kind,name,words)=>({html:SHP(SHAPE_ICON[words?'words':kind]),name,run:()=>NB2.addFigure(kind,words)}),sign=(l,name)=>({...sym(l),name});
/* the same pictures and names on the toolbar's sheet (desk.js) */
const SHAPE_NAME={cuboid:['Cuboid'],cube:['Cube'],cyl:['Cylinder'],cone:['Cone'],sph:['Sphere'],hemi:['Hemisphere'],pyr:['Pyramid'],prism:['Triangular prism','Prism'],frus:['Frustum of a cone','Frustum'],bar:['Bar chart'],pie:['Pie chart'],hist:['Histogram'],cum:['Cumulative frequency curve','Cumulative'],nline:['Number line'],venn:['Venn diagram, two sets','Venn'],venn3:['Venn diagram, three sets','Venn, 3 sets'],graph:['Graph and its table','Graph'],tri:['Triangle','Any'],right:['Right-angled triangle','Right-angled'],iso:['Isosceles triangle','Isosceles'],equi:['Equilateral triangle','Equilateral'],square:['Square'],rect:['Rectangle'],para:['Parallelogram'],rhom:['Rhombus'],trap:['Trapezium'],kite:['Kite'],quad:['Quadrilateral, any four sides','Quadrilateral'],penta:['Regular pentagon','Pentagon'],hexa:['Regular hexagon','Hexagon'],octa:['Regular octagon','Octagon'],poly:['Regular polygon, any number of sides','Any number'],line:['Line'],angle:['Angle'],elev:['Angle of elevation','Elevation'],dep:['Angle of depression','Depression'],bear:['Bearings and distances','Bearings'],circle:['Circle with its radius','Radius'],diam:['Circle with its diameter','Diameter'],chord:['Circle with a chord','Chord'],tang:['Circle with a tangent','Tangent'],cen:['Angle at the centre','At the centre'],same:['Angles in the same segment','Same segment'],semi:['Angle in a semicircle','Semicircle'],cyc:['Cyclic quadrilateral','Cyclic quad'],alt:['Tangent and chord','Alternate'],tans:['Two tangents','Two tangents'],sect:['Sector of a circle','Sector']};
const shapeIcon=k=>SHP(SHAPE_ICON[k]),shapeName=(k,short)=>SHAPE_NAME[k][short&&SHAPE_NAME[k][1]?1:0];
const TRI={...shape('tri','△'),f:1,pop:[shape('tri','Any'),shape('right','Right-angled'),shape('iso','Isosceles'),shape('equi','Equilateral'),...['square','rect','para','rhom','trap','kite','quad','penta','hexa','octa','poly'].map(k=>shape(k,SHAPE_NAME[k][1]||SHAPE_NAME[k][0])),shape('graph','Graph'),DRAWIT,shape('tri','Describe it',true),sym('\\triangle'),sym('\\cong'),sym('\\sim')]};
const ANG={...shape('angle','∠'),f:1,pop:[shape('angle','Angle'),shape('line','Line'),shape('elev','Elevation'),shape('dep','Depression'),shape('bear','Bearings'),sym('\\angle'),sym('\\perp'),sym('\\parallel')]};
const CIRC={...shape('circle','○'),f:1,pop:[shape('circle','Radius'),shape('diam','Diameter'),shape('chord','Chord'),shape('tang','Tangent'),...['cen','same','semi','cyc','alt','tans','sect'].map(k=>shape(k,SHAPE_NAME[k][1])),sym('\\odot'),c('⌒')]};
const LAY={
 Basic:[[...nums('789'),c('÷','\\div '),{tex:'\\tfrac{a}{b}',aria:'a⁄b',f:1,run:()=>act('s',['frac',2]),pop:[...FRACS,sym('\\%')]},s('√','sqrt',1)],[...nums('456'),c('×','\\times '),{label:'x²',f:1,run:()=>act('sq','2')},{...mac('log','log'),f:1}],[...nums('123'),c('−','-'),s('( )','paren',1),c('=')],[c('0'),c('.'),c('x'),c('+'),c('y'),c('±','\\pm '),c(';')]],
 Algebra:[[...nums('abcnkm')],[sym('x'),sym('y'),sym('z'),s('xₙ','sub',1),s('ⁿ√','nroot',2),s('|x|','abs',1)],[c('<'),c('>'),sym('\\le'),sym('\\ge'),sym('\\ne'),sym('\\approx')],[{...h(mac('log','log'),LOGS.slice(1)),f:1},mac('ln','ln'),sym('\\propto'),sym('\\therefore'),sym('\\Rightarrow'),sym('\\infty')],
  [h(c('Σ'),[c('Π'),mac('Σ with limits','sumab','Sum with limits'),mac('Π with limits','prodab','Product with limits')]),h(mac('f(x)','fx'),[mac('f⁻¹(x)','finv'),mac('g(x)','gx'),c('f∘g')]),h(sym('\\to'),[c('↦')]),sym('!','!'),h(MATRIX[0],MATRIX.slice(1)),sym('\\Delta')]],
 'Geometry & trig':[[h(fn('sin'),[mac('sin⁻¹','asin'),mac('cosec','cosec')]),h(fn('cos'),[mac('cos⁻¹','acos'),mac('sec','sec')]),h(fn('tan'),[mac('tan⁻¹','atan'),mac('cot','cot')]),h(sym('\\theta'),[sym('\\alpha'),sym('\\beta'),sym('\\gamma'),sym('\\phi'),sym('\\lambda'),c('ω')]),sym('\\pi'),h(sym('^\\circ','^{\\circ}'),[c('′'),c('″')])],
  [TRI,ANG,CIRC,h(c('A'),[VEC,SEG,ARC]),h(c('B'),[...'DEFGHKLM'].map(x=>c(x))),h(c('C'),[...'NOPQRSTXYZ'].map(x=>c(x)))],[...nums('12345'),EQ()],[...nums('67890'),grouped(c('.'))]],
 'Sets & stats':[[h(sym('\\in'),[sym('\\notin')]),h(sym('\\subset'),[sym('\\subseteq'),c('⊄'),c('⊃'),c('⊇')]),h(sym('\\cup'),[sym('\\cap')]),h(sym('\\emptyset'),[sym('\\xi')]),h(c('A′'),[c('B′')]),mac('n( )','nset','n(A)')],
  [mac('x\u0304','xbar'),h(sym('\\sigma'),[mac('σ²','sigma2'),sym('\\mu'),c('Σf'),c('Σfx')]),h(mac('ⁿPᵣ','{}^{n}P_{r}'),[mac('ⁿCᵣ','{}^{n}C_{r}'),sym('!','!')]),h(mac('P( )','prob','P(A)'),[mac('P(|)','probg','P(A|B)'),mac('P(′)','probc','P(A′)')]),h(c('ℕ'),[c('ℤ'),c('ℚ'),c('ℝ')]),s('{ }','brace',1)],
  [...nums('12345'),c(','),c(':')],[...nums('67890'),EQ(),h(sym('\\land'),[sym('\\lor'),sym('\\neg'),sym('\\Rightarrow'),sym('\\Leftrightarrow'),sym('\\forall'),sym('\\exists')])]],
 Calculus:[[h(mac('dy/dx','\\frac{dy}{dx}'),[mac('d/dx','\\frac{d}{dx}'),mac('d²y/dx²','d2ydx2'),mac('∂y/∂x','dydxp'),c('f′(x)')]),h(sym('\\int'),[mac('∫ₐᵇ','intab')]),h(mac('lim','lim'),[mac('lim x→0','lim0'),mac('lim x→∞','liminf')]),h(c('δx'),[c('Δx'),c('Δy')]),mac('eˣ','ex'),mac('ln','ln')],
  [sym('\\infty'),sym('\\to'),c('x'),c('y'),c('t'),c('+c')],[...nums('12345'),EQ()],[...nums('67890'),grouped(c('.'))]]};
/* ⌫ held (spec TYPE-03): one item every 80 ms, then from 1 s whole words or terms every 120 ms (three at a time from 1.4 s, so a
   15-word sentence clears in under 2 s) */
const del=()=>({label:'⌫',f:1,word:1,run:()=>act('del')});
/* the numbering pad (spec NUM-02): shown while the cursor is in the margin, and never remembered as a tab (KEY-14).
   Hold a, b or c for the capital (Q-02). A mark is finished by . ) • a quick key or → Write (R-05) */
const mk=(x,aria)=>({label:x,aria,run:()=>NB2.margin('ch',x)}),qk=(x,aria)=>({label:x,f:1,aria,run:()=>NB2.margin('mark',x)});
const cap=x=>({...mk(x),pop:[mk(x),mk(x.toUpperCase())]});
const NUMPAD=[[qk('1.','Quick 1.'),qk('1)','Quick 1)'),qk('(a)','Quick (a)'),qk('(i)','Quick (i)'),qk('•','Quick bullet')],
 [...'12345'].map(x=>mk(x)).concat(mk('.')),[...'67890'].map(x=>mk(x)).concat(mk(')')),
 [mk('('),cap('a'),cap('b'),cap('c'),mk('i'),mk('v'),mk('x')]];
const NUMEND=()=>[{label:'▾',f:1,aria:'Close the keys',run:()=>{S.kb=false;S.cur=true;render()}},{label:'⌫',f:1,run:()=>NB2.margin('del')},{label:'→ Write',f:1,aria:'Write',run:()=>NB2.margin('write')}];
/* what a screen reader says for a key (spec A11Y-08): words, never a bare sign ("minus", "x squared", "square root"). By the
   key's own label, else by the character it writes. data-k keeps the label itself, for CSS and the tests */
const SAY={'÷':'Divided by','×':'Times','−':'Minus','+':'Plus','=':'Equals','.':'Point',',':'Comma',';':'Semicolon',':':'Colon','?':'Question mark','!':'Factorial','·':'Dot, times','±':'Plus or minus','∓':'Minus or plus','/':'Slash','%':'Percent','-':'Hyphen','(':'Open bracket',')':'Close bracket',
 'a⁄b':'Stacked fraction',Stacked:'Stacked fraction',Slanted:'Slanted fraction','√':'Square root','∛':'Cube root','ⁿ√':'Nth root','x²':'Squared','x³':'Cubed','xⁿ':'Power','x⁻¹':'To the power minus 1','xₙ':'Subscript','x₀':'Subscript 0','( )':'Round brackets','[ ]':'Square brackets','{ }':'Curly brackets','| |':'Absolute value','|x|':'Absolute value',
 'log':'Log','log₁₀':'Log base 10','log₂':'Log base 2','log base b':'Log base b','ln':'Natural log','eˣ':'e to the power','10ˣ':'10 to the power',
 '2 × 2':'Matrix, 2 by 2','3 × 3':'Matrix, 3 by 3','Column':'Column matrix, 2 rows','Column of 3':'Column matrix, 3 rows','Square brackets':'Matrix, 2 by 2, square brackets','Determinant':'Determinant, 2 by 2','3 × 3 determinant':'Determinant, 3 by 3',
 '<':'Less than','>':'Greater than','≤':'Less than or equal to','≥':'Greater than or equal to','≠':'Not equal to','≈':'Approximately equal to','≡':'Identical to, or congruent','∝':'Proportional to','∴':'Therefore','∵':'Because','⇒':'Implies','⇔':'If and only if','⟺':'If and only if','∞':'Infinity','→':'Arrow, tends to','↦':'Maps to','°':'Degrees','′':'Prime, minutes','″':'Double prime, seconds',
 'Σ':'Sigma, sum','Π':'Capital pi, product','f(x)':'f of x','g(x)':'g of x','f⁻¹(x)':'f inverse of x','f∘g':'f composed with g','f′(x)':'f prime of x',
 'sin':'Sine','cos':'Cosine','tan':'Tangent','sin⁻¹':'Inverse sine','cos⁻¹':'Inverse cosine','tan⁻¹':'Inverse tangent','sec':'Secant','cosec':'Cosecant','cot':'Cotangent',
 'θ':'Theta','π':'Pi','α':'Alpha','β':'Beta','γ':'Gamma','λ':'Lambda','μ':'Mu','φ':'Phi','ϕ':'Phi','ω':'Omega','Δ':'Capital delta','σ':'Sigma, standard deviation','σ²':'Sigma squared, variance','ξ':'Xi, universal set',
 '∠':'Angle','△':'Triangle','○':'Circle, with its radius','Any':'Triangle','Angle':'Angle','Right-angled':'Right-angled triangle','Isosceles':'Isosceles triangle','Equilateral':'Equilateral triangle','Rectangle':'Rectangle','Parallelogram':'Parallelogram','Polygon':'Regular polygon','Graph':'Graph with its table','Describe it':'Describe a shape in words','Elevation':'Angle of elevation','Depression':'Angle of depression','Bearings':'Bearings and distances','Radius':'Circle with its radius','Diameter':'Circle with its diameter','Chord':'Circle with a chord','Tangent':'Circle with a tangent','⊥':'Perpendicular to','∥':'Parallel to','≅':'Congruent to','∼':'Similar to','~':'Similar to','⊙':'Circle','⌒':'Arc sign',
 '∈':'Is a member of','∉':'Is not a member of','⊂':'Is a subset of','⊆':'Is a subset of or equal to','⊄':'Is not a subset of','⊃':'Contains','⊇':'Contains or equals','∪':'Union','∩':'Intersection','∅':'Empty set','A′':'A complement','B′':'B complement','n(A)':'Number in a set','x\u0304':'x bar, mean','Σf':'Sum of f','Σfx':'Sum of f x','ⁿPᵣ':'n P r, permutations','ⁿCᵣ':'n C r, combinations','P(A)':'Probability','P(A|B)':'Probability of A given B','P(A′)':'Probability of not A','ℕ':'Natural numbers','ℤ':'Integers','ℚ':'Rational numbers','ℝ':'Real numbers','∧':'And','∨':'Or','¬':'Not','∀':'For all','∃':'There exists',
 'dy/dx':'dy by dx','d/dx':'d by dx','d²y/dx²':'Second derivative, d 2 y by d x squared','∂y/∂x':'Partial derivative','∫':'Integral','∫ₐᵇ':'Integral with limits','lim':'Limit','lim x→0':'Limit as x tends to 0','lim x→∞':'Limit as x tends to infinity','δx':'Small change in x','Δx':'Change in x','Δy':'Change in y','+c':'Plus c, constant',
 '◀':'Cursor left','▶':'Cursor right','▲':'Cursor up','▼':'Cursor down','⌫':'Delete','⇧':'Capital letters','space':'Space','↵ next line':'Next line','▾':'Close the keys','→ Write':'Write'};
/* on the ABC tab ! ? and . are punctuation, not maths */
const SAYTX={'!':'Exclamation mark','.':'Full stop','-':'Hyphen'};
const keyName=k=>k.aria||k.label||(k.html&&k.name)||(k.code==='ch'&&NB2.chars(k.arg))||k.name||k.tex;
const sayKey=(k,abc)=>{const l=String(keyName(k)).trim(),w=(abc&&SAYTX[l])||SAY[l]||l;return (/^[A-Z]$/.test(l)?'Capital '+l:w)};
const TABS=['Basic','Algebra','Geometry & trig','Sets & stats','Calculus','ABC','Phone'];
function keys(){const kb=$('#kb');if(!kb)return phoneSync();const t=TABS;
 let rows;if(S.tab==='ABC'){rows=['qwertyuiop','asdfghjkl','zxcvbnm'].map(r=>[...r].map(x=>{const v=S.shift?x.toUpperCase():x;return{label:v,run:()=>{S.shift=false;act('tx',v)}}}));rows[2].unshift({label:'⇧',f:1,run:()=>{S.shift=!S.shift;keys()}});rows[2].push(del());
  const typed=x=>({label:x,run:()=>act('tx',x)});rows.unshift([...'1234567890'].map(typed));rows.push([...(window.SHAPER&&SHAPER.words?'.,;:=∠°-':'.,;:?-()')].map(typed))}else if(S.tab==='Phone')rows=[];else if(S.tab==='Num')rows=NUMPAD.map(r=>r.slice());else rows=LAY[S.tab].map(r=>S.tab==='Basic'?r.map(grouped):r);
 if(S.tab==='Num')rows.push(NUMEND());else if(S.tab!=='Phone')   /* Phone: Gboard has its own arrows, Enter and ⌫ (PHONE-02) */
 rows.push(Object.assign([{label:'◀',f:1,run:()=>act('left')},{label:'▲',f:1,run:()=>act('up')},{label:'▼',f:1,run:()=>act('down')},{label:'▶',f:1,run:()=>act('right')},{label:'space',run:()=>act(S.tab==='ABC'?'tx':'ch',S.tab==='ABC'?' ':'\\ ')},{label:'↵ next line',html:'↵<small>next line</small>',f:1,run:nextLine},...(S.tab==='ABC'?[]:[del()])],{nav:1}));
 if(typeof fitKeep==='function')fitKeep();
 const tb=(x,l=x)=>`<button class="${x===S.tab?'on':''}" data-tab="${x}" aria-pressed="${x===S.tab}">${l}</button>`;
 kb.innerHTML=`<div id="tabs"><div class="tscroll">${S.tab==='Num'?tb('Num','1. Numbering'):''}${t.map(x=>tb(x)).join('')}</div>${S.tab==='Phone'?'<span class="phint"><button type="button" class="pshow" aria-label="Show the phone keyboard">⌨ Show</button><button type="button" class="mkm" hidden aria-label="Make maths of what was typed">Make maths</button></span>':''}</div>`;
 kb.classList.toggle('numpad',S.tab==='Num');kb.classList.toggle('phone',S.tab==='Phone');kb.classList.toggle('short',!!S.short);
 /* a very short screen (spec EDGE-33, main.js shortCheck): the tab strip moves into the tool bar, which becomes one row that
    scrolls sideways (▾ stays at its left) */
 const tl=document.querySelector('.work .tools');if(tl){tl.classList.toggle('one',!!S.short);let tt=tl.querySelector('.ttabs');
  if(S.short){if(!tt){tt=document.createElement('span');tt.className='ttabs';tl.appendChild(tt)}tt.innerHTML=(S.tab==='Num'?tb('Num','1. Numbering'):'')+t.map(x=>tb(x)).join('')+(S.tab==='Phone'?'<button type="button" class="pshow" aria-label="Show the phone keyboard">⌨ Show</button>':'');
   const ps=tt.querySelector('.pshow');if(ps)ps.onclick=()=>phoneFocus(true)}
  else if(tt)tt.remove()}
 rows.forEach(r=>{const d=document.createElement('div');d.className='row'+(r.nav?' nav':'');r.forEach(k=>{const b=document.createElement('button');b.className='k'+(k.f?' f':'')+(k.pop?' more':'');if(k.tex)b.innerHTML=K(k.tex);else if(k.html)b.innerHTML=k.html;else b.textContent=k.label;b.dataset.k=keyName(k);b.setAttribute('aria-label',sayKey(k,S.tab==='ABC')+(k.pop?'. Hold for more':''));if(k.label==='⇧')b.setAttribute('aria-pressed',!!S.shift);if(k.label==='→ Write')b.style.flex=2.4;if(k.code&&!NB2.can(k.code,k.arg)){b.disabled=true;b.classList.add('off');b.title='Not in the new engine yet'}hold(b,k);d.appendChild(b)});kb.appendChild(d)});
 const ph=kb.querySelector('.phint .pshow');if(ph)ph.onclick=()=>phoneFocus(true);
 /* Make maths (spec TYPE-12): x^2, sqrt(16), 1/2 typed with the phone keyboard become structures */
 const mm=kb.querySelector('.phint .mkm');if(mm)mm.onclick=()=>{if(B2())NB2.makeMaths()};
 tabInView(kb);if(window.SHAPER)SHAPER.keys();   /* the wide key says 'next part' while a shape is filled in */
 document.querySelectorAll('#kb [data-tab],.work .tools [data-tab]').forEach(b=>b.onclick=()=>pickTab(b.dataset.tab));swipeTabs(kb,t);phoneSync();
 if(typeof fit==='function'&&typeof B2==='function'&&B2())fit();
 if(typeof shortCheck==='function')shortCheck()}
/* the marked tab is always the one whose keys show, fully in view (spec KEY-02): after Hide/Show, a page turn, reopening and Phone */
function tabInView(kb){const sc=kb.querySelector('.tscroll');if(!sc)return;sc.scrollLeft=S.tabX||0;const on=sc.querySelector('.on');
 if(on){const l=on.offsetLeft,r=l+on.offsetWidth;if(l<sc.scrollLeft)sc.scrollLeft=Math.max(0,l-6);else if(r>sc.scrollLeft+sc.clientWidth)sc.scrollLeft=r-sc.clientWidth+6}
 S.tabX=sc.scrollLeft;sc.onscroll=()=>{S.tabX=sc.scrollLeft}}
/* swipe the keys left or right to change tab (the space bar keeps its own slide, which moves the cursor) */
let SWIPED=0,swp=null;
function swipeTabs(kb,t){
 kb.onpointerdown=e=>{swp=e.target.closest('.row')&&!e.target.closest('[data-k="space"]')?{x:e.clientX,y:e.clientY}:null};
 kb.onpointercancel=()=>{swp=null};
 kb.onpointerup=e=>{const s=swp;swp=null;if(!s||S.tab==='Num')return;const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(Math.abs(dx)<56||Math.abs(dx)<1.8*Math.abs(dy))return;
  const n=t.indexOf(S.tab)+(dx<0?1:-1);if(n<0||n>=t.length)return;
  SWIPED=Date.now();pickTab(t[n])}}
/* the last tab is remembered for the whole app (KEY-14); the numbering pad never is, and Phone only while the app runs */
function pickTab(t){if(t==='Num')return;if(S.tab==='Num'&&window.NB2)NB2.margin('leave');if((S.tab==='Phone')!==(t==='Phone')){if(S.tab==='Phone')phoneAway();if(typeof camSwap==='function')camSwap()}S.tab=t;if(t!=='Phone'&&TABS.includes(t)&&DATA.tab!==t){DATA.tab=t;save()}keys()}
let POPOFF=null;
function closePop(){const p=document.getElementById('fpop');if(p)p.remove();if(POPOFF){document.removeEventListener('pointerdown',POPOFF,true);POPOFF=null}}
/* after a choice the finger is still coming up: swallow that touch's click so it never reaches the key (or tab) underneath */
function swallow(){const T=['click','pointerup','mouseup','touchend'],f=e=>{e.preventDefault();e.stopPropagation()};
 /* ...but only that touch: the next finger down (a quick next key) goes through at once */
 const off=()=>{T.forEach(t=>document.removeEventListener(t,f,true));document.removeEventListener('pointerdown',off,true)};
 T.forEach(t=>document.addEventListener(t,f,true));document.addEventListener('pointerdown',off,true);setTimeout(off,400)}
function pick(o){closePop();swallow();o.run()}
/* the strip stays on the screen (spec KEY-08): 8 px from the edges, above the key, never over the tab strip; it wraps onto a
   second row when it is wider than the screen */
function showPop(b,opts){closePop();const p=document.createElement('div');p.id='fpop';
 opts=opts.filter(o=>!o.code||NB2.can(o.code,o.arg));if(opts.length>6)p.classList.add('grid');
 opts.forEach(o=>{const x=document.createElement('button');x.className='k f';x.innerHTML=(o.tex?K(o.tex):o.html||'<span></span>')+(o.name?`<small>${o.name}</small>`:'');if(!o.tex&&!o.html)x.firstChild.textContent=o.label;x.dataset.k=o.name||keyName(o);x.setAttribute('aria-label',o.name?SAY[o.name]||o.name:sayKey(o));x._o=o;
  x.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
  x.onpointerup=e=>{e.preventDefault();e.stopPropagation();pick(o)};p.appendChild(x)});
 const M=8;p.style.maxWidth=(innerWidth-2*M)+'px';document.body.appendChild(p);
 const r=b.getBoundingClientRect(),w=p.offsetWidth,ht=p.offsetHeight,tabs=document.getElementById('tabs'),tr=tabs?tabs.getBoundingClientRect():null;
 let top=r.top-ht-8;if(tr&&top<tr.bottom&&top+ht>tr.top-2)top=tr.top-ht-8;   /* it would cover the tab strip: above it instead */
 /* the keys beside the page (EDGE-30) and no room above: over the page instead, level with the key */
 const lv=typeof beside==='function'&&beside()&&r.top-ht-8<M;if(lv)top=Math.min(innerHeight-ht-M,r.top+r.height/2-ht/2);
 p.style.left=lv?Math.max(M,Math.min(r.left-w-M,innerWidth-w-M))+'px':Math.max(M,Math.min(innerWidth-w-M,r.left+r.width/2-w/2))+'px';p.style.top=Math.max(M,top)+'px';
 /* a touch outside only closes the pop-up; it is not passed on to whatever is underneath */
 setTimeout(()=>{if(!document.getElementById('fpop'))return;POPOFF=e=>{if(e.target.closest&&e.target.closest('#fpop'))return;e.preventDefault();e.stopPropagation();closePop();swallow()};document.addEventListener('pointerdown',POPOFF,true)},0)}
/* a key acts only when the finger came down on it (spec CUR-02): the tap that opens the keyboard must never type the key
   that appears under it (B-19). A click with no pointer (detail 0: a hardware key or the screen reader) still acts.
   A finger that lands within 80 ms of the keys appearing belongs to the opening tap (a bounce), not to a key. */
let KBOPEN=0;
/* every key held now, so leaving the app (spec GEST-04) or Back can end them: no strip, no repeat left running */
const HOLDS=new Set();
function stopHolds(){closePop();for(const f of [...HOLDS])f();HOLDS.clear()}
function hold(b,k){let t,iv,pt,popped=false,sx=null,slid=false,rpt=false,down=false;const repeat=['◀','▶','▲','▼','⌫'].includes(k.label),space=k.label==='space';
 const stop=()=>{clearTimeout(t);clearInterval(iv);clearTimeout(pt);HOLDS.delete(stop)};
 /* ⌫ held: items first, then words (TYPE-03) */
 const wipe=t0=>{if(!b.isConnected||!B2())return stop();const el=Date.now()-t0;
  if(!k.word||el<1000){k.run();t=setTimeout(()=>wipe(t0),80)}else{for(let i=el<1400?1:3;i>0;i--)act('delword');t=setTimeout(()=>wipe(t0),120)}};
 b.onpointerdown=e=>{down=Date.now()-KBOPEN>250;slid=rpt=false;popped=false;sx=e.clientX;HOLDS.add(stop);const t0=Date.now();
  if(k.pop)pt=setTimeout(()=>{popped=true;showPop(b,k.pop)},300);if(space)b.setPointerCapture(e.pointerId);
  if(k.label==='⌫')t=setTimeout(()=>{rpt=true;wipe(t0)},300);else if(repeat)t=setTimeout(()=>{rpt=true;iv=setInterval(()=>{if(!b.isConnected||!B2())return stop();k.run()},85)},380)};
 b.onpointermove=e=>{if(!space||sx===null)return;const d=e.clientX-sx;if(Math.abs(d)>14){slid=true;sx=e.clientX;act(d<0?'left':'right')}};
 b.onpointerup=e=>{stop();sx=null;if(popped){const o=document.elementFromPoint(e.clientX,e.clientY),x=o&&o.closest&&o.closest('#fpop .k');if(x&&x._o){e.preventDefault();pick(x._o)}}};
 b.onpointercancel=b.onpointerleave=()=>{stop();sx=null};
 b.oncontextmenu=e=>e.preventDefault();
 b.onclick=e=>{if((down||e.detail===0)&&!slid&&!rpt&&!popped&&Date.now()-SWIPED>450){TIMING.mark(e);k.run()}slid=rpt=popped=down=false}}

/* ---------- the Phone tab: his own Android keyboard (with its autocorrect and word suggestions) writes into the note ----------
   A hidden text box holds what the phone keyboard writes. Each change is compared with the last one: letters removed become
   backspaces, letters added are typed into the note as text, a new line is the next line. It starts with one space, so a
   backspace on an empty box still reaches us. Moving the cursor on the page starts it afresh.
   The box lives outside the app's drawing (spec PHONE-03): the page and the keys are drawn again often, and a text box that is
   taken away loses the focus, which closes Gboard. Taps on the page, the tools and the keys never take the focus from it. */
const PH={ta:null,prev:' ',comp:false,busy:false};
const PHONE_PASTE=24;   /* more characters than this arriving at once is a paste, not typing (a swiped word is shorter) */
function phoneBox(){let ta=document.getElementById('phonein');if(ta)return PH.ta=ta;ta=document.createElement('textarea');ta.id='phonein';
 Object.assign(ta,{value:' ',spellcheck:true});ta.setAttribute('autocapitalize','sentences');ta.setAttribute('autocorrect','on');ta.setAttribute('autocomplete','off');ta.setAttribute('aria-label','Type with the phone keyboard');ta.setAttribute('enterkeyhint','enter');
 document.body.appendChild(ta);PH.ta=ta;PH.prev=' ';ta.addEventListener('input',phoneInput);
 /* a word being written (spec PHONE-05): Gboard's suggestions, autocorrect and swipe typing replace the word as a whole while it
    is "composing"; the page follows each change, and a fresh start waits until the word is finished */
 ta.addEventListener('compositionstart',()=>{PH.comp=true});
 ta.addEventListener('compositionend',()=>{PH.comp=false;phoneInput()});
 ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();phoneInput();nextLine();phoneReset()}});
 return ta}
/* the box takes the focus (in the tap itself, so Android shows its keyboard); again only when it lost it */
function phoneFocus(again){const ta=phoneBox();if(document.activeElement===ta){if(!again)return;ta.blur()}else{ta.value=' ';PH.prev=' ';PH.comp=false}   /* Show: focus again, which brings the phone keyboard back */
 try{ta.focus({preventScroll:true})}catch(e){ta.focus()}ta.setSelectionRange(ta.value.length,ta.value.length)}
/* Phone is on only while its tab shows with the keys open: otherwise the phone keyboard is closed (▾, Back, another tab) */
/* While Aa is open the phone keyboard is closed too (B-26): nothing typed may reach the page under the panel, and a tap where
   Gboard was is a tap outside the panel, which closes it (main.js) and brings Gboard back in that same tap */
function phoneSync(){const on=typeof B2==='function'&&B2()&&S.kb&&S.tab==='Phone'&&!S.panel&&!S.sheet;const ta=document.getElementById('phonein');
 if(on)phoneFocus();else if(ta&&document.activeElement===ta){phoneInput();ta.blur()}}   /* the word being written is kept first (PHONE-05, PHONE-08) */
/* what the box holds is compared with what it held: the characters after the part they share are taken off the page and the
   new ones typed. Counted in characters, not UTF-16 halves, so an emoji or a rare symbol is never cut in two */
function phoneInput(){const ta=PH.ta;if(!ta||PH.busy)return;
 const cur=ta.value,prev=PH.prev;if(cur===prev)return;   /* nothing new (also when the box is only being read before a blur) */
 /* a letter that still arrives while Aa is open (the phone keyboard was slow to close) is dropped, and closes the panel */
 if(S.panel&&B2()){ta.value=PH.prev;ta.setSelectionRange(ta.value.length,ta.value.length);return panelShut()}
 if(!B2()){PH.prev=cur;return}
 let p=0;while(p<cur.length&&p<prev.length&&cur[p]===prev[p])p++;
 if(p>0&&p<prev.length&&/[\uD800-\uDBFF]/.test(prev[p-1]))p--;   /* never split a surrogate pair */
 const gone=[...prev.slice(p)].length,added=cur.slice(p);
 /* busy: a new line inside what arrived starts the box afresh (nb2.js calls phoneReset), which must not read the box again
    halfway through */
 /* a paste into the phone keyboard (its clipboard, or Paste in a long press): many characters at once, or several lines, go in
    as one paste (spec TYPE-10, EDGE-14, EDGE-17): one undo step, cleaned, wrapped a piece at a time */
 const big=[...added].length>PHONE_PASTE||(/\n/.test(added)&&added.replace(/\n/g,'').length>0);
 let line=false;PH.busy=true;try{for(let i=0;i<gone;i++)act('del');if(big&&B2()){NB2.pasteText(added);line=true}else for(const ch of added){if(ch==='\n'){nextLine();line=true;continue}act('tx',ch)}}finally{PH.busy=false}
 PH.prev=ta.value;   /* what the box holds now: a new line may have started it afresh already */
 if(line||!cur.length)phoneReset();       /* a new line, or the space at the front was taken: start afresh */
}
/* the cursor moved on the page: what the box holds no longer matches what is around the cursor. A word still being written is
   finished where it is first (PHONE-05): its letters are on the page already, and the phone keyboard is told the box is new */
function phoneReset(){const ta=PH.ta;if(!ta||!ta.isConnected)return;if(document.activeElement===ta)phoneInput();
 ta.value=' ';PH.prev=' ';PH.comp=false;ta.setSelectionRange(1,1)}
/* leaving the app or coming back to it (spec PHONE-08, EDGE-16: the keyboard can be changed in Android's settings meanwhile):
   what was typed is kept, and the phone keyboard is asked for again when the Phone tab is still the one open */
function phoneAway(){if(PH.ta&&document.activeElement===PH.ta)phoneInput()}
function phoneBack(){if(typeof B2==='function'&&B2()&&S.kb&&S.tab==='Phone'&&!S.panel){const ta=phoneBox();if(document.activeElement!==ta)phoneFocus();else phoneInput()}}
function kbOpened(){KBOPEN=Date.now();if(window.CALC)CALC.keysOpened();   /* nb2.js: the keyboard is about to appear under the finger */
 if(RO){S.kb=false;if(window.NB2)NB2.hint(RO_HINT)}}   /* read only (spec SAVE-05): the keys never open, so nothing is typed that would be lost */
/* a finger on the page, the tools or the keys must never take the focus from the phone keyboard's box (PHONE-03): the
   mouse-down that would move the focus is cancelled; taps and holds still work (they are pointer events) */
document.addEventListener('mousedown',e=>{const t=e.target;if(t&&t.closest&&t.closest('#page,.tools,#kb,#nbbar,#fpop,#selui,#calc,#figline')&&t.id!=='phonein'||PH.ta&&document.activeElement===PH.ta&&t&&t.closest&&!t.closest('input,textarea,select,[contenteditable]'))e.preventDefault()},true);   /* and anywhere else while it types: a tap in the gap as the phone keyboard slides up took the focus and shut it */
