/* Motor da Bigorna: spec -> peças -> GLB/FBX, correção por diferença e animação.
   Sem DOM: roda na página (window.Bigorna) e no Node (require). Precisa do three r128.
   Cada criar() tem a própria paleta e os próprios materiais: no servidor, um pedido não enxerga os materiais do outro. */
(function(raiz,f){if(typeof module==='object'&&module.exports)module.exports=f();else raiz.Bigorna=f()})(typeof self!=='undefined'?self:this,function(){
'use strict';
function criar(THREE,op){
var log=op&&op.log||function(){};

/* ---------- utilidades ---------- */
var f2=function(n){return n.toFixed(2).replace('.',',')};
var slug=function(s){return String(s||'peca').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')||'peca'};
var num=function(v,d){v=Number(v);return isFinite(v)?v:d};
var rad=function(d){return (Number(d)||0)*Math.PI/180};

/* ---------- paleta e materiais ---------- */
var PAL={osso:'#ded9cc',grafite:'#4a4e56',preto:'#1c1d21',laranja:'#e8701e',metal:'#96989c',led_verde:'#3ddc84',led_ambar:'#ffb020',led_azul:'#3aa0ff',vidro:'#9fd4e6',tela:'#0b1c26',madeira:'#89512f',casca:'#65402b',folha_verde:'#477d35',folha_clara:'#83a94b',folha_seca:'#a58a45',musgo:'#536b32',pedra:'#77766f',terra:'#765238',areia:'#c4aa75',neve:'#e8f0ed',cobre:'#b66b43',ouro:'#d6ad45',aco:'#78838d',borracha:'#24272a',tecido:'#77716a',basalto:'#2e2a2b',lava:'#ff5208'};
var PALNAMES={osso:'osso',grafite:'grafite',preto:'preto',laranja:'laranja',metal:'metal',led_verde:'LED verde',led_ambar:'LED âmbar',led_azul:'LED azul',vidro:'vidro',tela:'tela',madeira:'madeira',casca:'casca',folha_verde:'folha verde',folha_clara:'folha clara',folha_seca:'folha seca',musgo:'musgo',pedra:'pedra',terra:'terra',areia:'areia',neve:'neve',cobre:'cobre',ouro:'ouro',aco:'aço',borracha:'borracha',tecido:'tecido',basalto:'basalto',lava:'lava'};
var MATDEF={osso:{r:.55,m:.05},grafite:{r:.6,m:.3},preto:{r:.75,m:.1},laranja:{r:.5,m:.05},metal:{r:.35,m:.85},led_verde:{e:1},led_ambar:{e:1},led_azul:{e:1},vidro:{g:1},tela:{s:1},madeira:{r:.88,m:0},casca:{r:1,m:0},folha_verde:{r:.92,m:0},folha_clara:{r:.9,m:0},folha_seca:{r:.95,m:0},musgo:{r:1,m:0},pedra:{r:.96,m:0},terra:{r:1,m:0},areia:{r:1,m:0},neve:{r:.82,m:0},cobre:{r:.32,m:.88},ouro:{r:.24,m:.92},aco:{r:.3,m:.9},borracha:{r:.98,m:0},tecido:{r:1,m:0},basalto:{r:.82,m:.1},lava:{e:1,emissiveIntensity:1,brilho:3}};
var MATS={},PBR_HOOK=null;/* gancho p/ futuro importador PBR: function(material,def) */
var lin=function(hex){return new THREE.Color(hex||'#888888').convertSRGBToLinear()};
function getMat(k){
  if(MATS[k])return MATS[k];
  var d=MATDEF[k]||{},m=new THREE.MeshStandardMaterial({color:lin(PAL[k]),roughness:d.r==null?.5:d.r,metalness:d.m||0});
  m.name=k;
  if(d.e){m.emissive=lin(PAL[k]);m.emissiveIntensity=d.emissiveIntensity||1.2;m.roughness=.4}
  if(d.g||d.opacity!=null&&d.opacity<1){m.transparent=true;m.opacity=d.opacity==null?.35:d.opacity;m.roughness=d.r==null?.05:d.r;m.depthWrite=false}
  if(d.s){m.emissive=lin('#1d7f9e');m.emissiveIntensity=.55;m.roughness=.3}
  if(d.emissive){m.emissive=lin(d.emissive);m.emissiveIntensity=d.emissiveIntensity==null?.5:d.emissiveIntensity}
  if(d.dbl)m.side=THREE.DoubleSide;
  if(d.brilho)m.userData.brilho=d.brilho;/* força extra que só vai no arquivo: na tela o que passa de 1 estoura pra branco */
  if(d.pbr&&PBR_HOOK)PBR_HOOK(m,d);
  return MATS[k]=m;
}
function applyPalette(){
  Object.keys(MATS).forEach(function(id){
    var k=id.replace(/~cor$/,'');if(PAL[k])MATS[id].color.copy(lin(PAL[k]));
    if(MATDEF[k]&&MATDEF[k].e)MATS[id].emissive.copy(lin(PAL[k]));
  });
}
var clamp01=function(v){return Math.max(0,Math.min(1,v))};
/* Aceita #RGB, #RRGGBB e #RRGGBBAA (com ou sem #). Retorna {hex,a} ou null. */
function parseHex(v){
  var m=/^#?([0-9a-f]{3,8})$/i.exec(String(v==null?'':v).trim());if(!m)return null;
  var h=m[1];if(h.length===3||h.length===4)h=h.replace(/./g,'$&$&');
  if(h.length!==6&&h.length!==8)return null;
  return {hex:'#'+h.slice(0,6).toLowerCase(),a:h.length===8?parseInt(h.slice(6),16)/255:1};
}
/* Define/atualiza material 'key' a partir de um objeto da spec. Herda de d.base e aplica sobrescritas locais.
   Opacidade: "opacidade" (1=sólido) manda; "transparencia" (0=sólido, 1=invisível) só vale sem opacidade; senão usa o alfa do HEX. */
function defineMat(key,d,warns){
  d=d||{};var base=d.base&&MATDEF[d.base]?d.base:null;
  if(d.base&&!base)warns.push('Material "'+key+'": base "'+d.base+'" não existe, ignorada.');
  var o=base?Object.assign({},MATDEF[base]):{},c=null;
  if(d.cor!=null){c=parseHex(d.cor);if(!c)warns.push('Material "'+key+'": cor "'+d.cor+'" inválida, usei '+(base?'a da base':'cinza')+'.')}
  PAL[key]=c?c.hex:(base?PAL[base]:'#888888');PALNAMES[key]=String(d.nome||PALNAMES[key]||key);
  if(d.rugosidade!=null)o.r=clamp01(num(d.rugosidade,.7));
  if(d.metalico!=null)o.m=clamp01(num(d.metalico,0));
  var op=d.opacidade!=null?num(d.opacidade,1):d.transparencia!=null?1-num(d.transparencia,0):(c&&c.a<1?c.a:null);
  if(op!=null){o.opacity=clamp01(op);o.g=o.opacity<1?1:0}
  if(d.transparente===true)o.g=1;
  var em=d.emissivo!=null?d.emissivo:d.emissao;
  if(em!=null){var e=parseHex(em);if(e){o.emissive=e.hex;o.e=0}else warns.push('Material "'+key+'": emissivo inválido.')}
  var ei=d.intensidade_emissiva!=null?d.intensidade_emissiva:d.intensidade_emissao;
  if(ei!=null)o.emissiveIntensity=Math.max(0,num(ei,1));else if(o.emissive&&o.emissiveIntensity==null)o.emissiveIntensity=1;
  if(d.lado_duplo!=null)o.dbl=!!d.lado_duplo;
  if(d.procedural!=null)warns.push('Material "'+key+'": "procedural" não existe, use "textura": {"tipo":"ruido","escala":0.3,"forca":0.6,"semente":5}.');
  if(d.textura!=null){
    var po=typeof d.textura==='object'?d.textura:{tipo:d.textura},tt=String(po.tipo||'').trim(),img=/^(data:|https?:)/i.test(tt)||tt.length>200;
    if(ehFoto(po))o.tx={tipo:tt,img:true,foto:[tt,po.normal,po.aspereza].map(function(u){return u?String(u).trim():null}),escala:Math.max(.005,num(po.escala!=null?po.escala:d.escala_textura,1)),forca:1,giro:false,semente:num(po.semente,91),auto:po.veio===true,relevo:clamp01(num(po.relevo!=null?po.relevo:d.relevo,1))};
    else if(/^https?:/i.test(tt))warns.push('Material "'+key+'": textura por link só é baixada pelo servidor MCP; aqui cole o PNG como data:image/png;base64,...');
    else if(!img&&!TEXTURAS[tt])warns.push('Material "'+key+'": textura "'+tt+'" não existe; tem '+Object.keys(TEXTURAS).join(', ')+' ou um PNG.');
    else{o.tx={tipo:tt,img:img,escala:Math.max(img||!TEXTURAS[tt].cel?.005:.0005,num(po.escala!=null?po.escala:d.escala_textura,img?.5:TEXTURAS[tt].escala))*(img?1:TEXTURAS[tt].cel||1),forca:clamp01(num(po.forca!=null?po.forca:d.forca_textura,.6)),giro:num(po.giro!=null?po.giro:d.giro_textura,0)%180===90,semente:num(po.semente,91),auto:tt==='veio'&&po.giro==null&&d.giro_textura==null,relevo:clamp01(num(po.relevo!=null?po.relevo:d.relevo,img?0:TEXTURAS[tt].rel))};}
    if(o.tx&&o.tx.img&&d.cor==null&&!base)PAL[key]='#ffffff';
  }
  if(d.arranhoes!=null){
    var ar=d.arranhoes,ao=ar&&typeof ar==='object'?ar:{quantidade:ar},qt=ao.quantidade==null||ao.quantidade===true?.5:ao.quantidade===false?0:Number(ao.quantidade),ac=ao.cor!=null?parseHex(ao.cor):null;
    if(!isFinite(qt)){warns.push('Material "'+key+'": "arranhoes" inválido, usei 0.5. Use true, 0 a 1 ou {"quantidade":0.5,"cor":"#b8bcc2","metalico":0.9,"semente":3}.');qt=.5}
    if(ao.cor!=null&&!ac)warns.push('Material "'+key+'": cor dos arranhões "'+ao.cor+'" inválida, usei a automática.');
    var tb=o.tx||{tipo:'liso',img:false,escala:Math.max(.005,num(d.escala_textura,LISO.escala)),forca:0,giro:false,semente:91,auto:false,relevo:0},rl=d.textura&&d.textura.relevo!=null?d.textura.relevo:d.relevo;
    if(clamp01(qt)>0)o.tx=Object.assign({},tb,{arr:{q:clamp01(qt),cor:ac?ac.hex:null,m:ao.metalico!=null?clamp01(num(ao.metalico,0)):null,semente:num(ao.semente,tb.semente),fundo:.004*clamp01(num(rl,.5))}});
    else if(o.tx){if(o.tx.tipo==='liso')delete o.tx;else{o.tx=Object.assign({},o.tx);delete o.tx.arr}}
  }
  if(d.tipo==='pbr'){o.pbr={texturas:d.texturas||{},repeticao:d.repeticao||[1,1]};if(!PBR_HOOK)warns.push('Material "'+key+'": texturas PBR ainda não são importadas; usei só cor/rugosidade/metalico.')}
  MATDEF[key]=o;Object.keys(MATS).forEach(function(id){if(id===key||id.indexOf(key+'~')===0)delete MATS[id]});return key;
}
/* Material fotográfico: "textura":{"tipo":cor,"normal":relevo,"aspereza":brilho}, cada um um link de JPG, PNG ou WebP. Quem chama baixa e decodifica antes (IMAGENS); o motor não acessa a rede.
   Os mapas seguem o glTF: normal com o verde pra cima, aspereza no canal G. O arquivo original vai inteiro pro GLB, sem recomprimir. */
var IMAGENS={};
function ehFoto(t){return !!t&&typeof t==='object'&&(/^\/texturas\//.test(String(t.tipo||'').trim())||/^(https?:|\/)/i.test(String(t.tipo||'').trim())&&!!(t.normal||t.aspereza))}
function fotosDe(spec){
  var r={};(function anda(v){if(!v||typeof v!=='object')return;if(ehFoto(v.textura))[v.textura.tipo,v.textura.normal,v.textura.aspereza].forEach(function(u){if(u)r[String(u).trim()]=1});Object.keys(v).forEach(function(k){anda(v[k])})})({m:spec&&spec.materiais,p:spec&&spec.partes});
  return Object.keys(r);
}
function fotoTex(tx){
  var key='foto'+JSON.stringify([tx.foto,tx.relevo]);if(TXC[key])return TXC[key];
  var L=tx.foto.map(function(u){if(!u)return null;var im=IMAGENS[u];if(!im)throw new Error('a imagem '+u+' não foi carregada');return im});
  var faz=function(im,srgb,vira){if(!im)return null;var d=im.rgba;if(vira){d=d.slice();for(var i=1;i<d.length;i+=4)d[i]=255-d[i]}var t=texDados(d,im.w,im.h,srgb);t.anisotropy=8;t.image.bytes=im.bytes;t.image.mime=im.mime;return t};/* aqui o v cresce pra baixo da imagem: o verde do relevo inverte na tela, e no arquivo vai o original */
  return TXC[key]={cor:faz(L[0],true),relevo:tx.relevo>0?faz(L[1],false,true):null,brilho:faz(L[2]),foto:true,forca:tx.relevo};
}
function registerSpecMaterials(spec){
  var warns=[],defs=spec&&spec.materiais||{};
  Object.keys(defs).forEach(function(k){
    if(!/^[_a-zA-Z0-9-]{1,48}$/.test(k)){warns.push('Material "'+k+'" ignorado: nome inválido.');return}
    defineMat(k,defs[k],warns);
  });
  return warns;
}
/* Resolve o campo "material" de uma peça: nome, "#HEX" ou objeto {base,cor,...}. */
function matKey(ref,idx,warns){
  if(ref&&typeof ref==='object')return defineMat('_peca'+idx,ref,warns);
  if(typeof ref==='string'&&ref.charAt(0)==='#')return defineMat('_peca'+idx,{cor:ref},warns);
  if(MATDEF[ref])return ref;
  if(ref!=null)warns.push('Parte '+(idx+1)+': material "'+ref+'" não existe, usei grafite.');
  return 'grafite';
}

/* ---------- peças ---------- */
function crease(g,deg){
  g=g.index?g.toNonIndexed():g;
  var pos=g.attributes.position,n=pos.count,fn=[],map={};
  var key=function(i){return Math.round(pos.getX(i)*1e4)+','+Math.round(pos.getY(i)*1e4)+','+Math.round(pos.getZ(i)*1e4)};
  var a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  for(var f=0;f<n;f+=3){
    a.fromBufferAttribute(pos,f);b.fromBufferAttribute(pos,f+1);c.fromBufferAttribute(pos,f+2);
    fn.push(new THREE.Vector3().subVectors(c,b).cross(new THREE.Vector3().subVectors(a,b)).normalize());
    for(var k=0;k<3;k++){var kk=key(f+k);(map[kk]=map[kk]||[]).push(f/3)}
  }
  var th=Math.cos(deg*Math.PI/180),out=new Float32Array(n*3);
  for(var i=0;i<n;i++){
    var base=fn[Math.floor(i/3)],acc=new THREE.Vector3();
    map[key(i)].forEach(function(fi){if(fn[fi].dot(base)>=th)acc.add(fn[fi])});
    acc.normalize();out[i*3]=acc.x;out[i*3+1]=acc.y;out[i*3+2]=acc.z;
  }
  g.setAttribute('normal',new THREE.BufferAttribute(out,3));
  return g;
}
function roundShape(hw,hh,k,soft){
  var sh=new THREE.Shape();
  k=Math.min(k,hw*.9,hh*.9);
  if(!(k>=.0015)){sh.moveTo(-hw,-hh);sh.lineTo(hw,-hh);sh.lineTo(hw,hh);sh.lineTo(-hw,hh);sh.closePath();return sh}
  if(soft){
    sh.moveTo(-hw+k,-hh);sh.lineTo(hw-k,-hh);sh.absarc(hw-k,-hh+k,k,-Math.PI/2,0,false);
    sh.lineTo(hw,hh-k);sh.absarc(hw-k,hh-k,k,0,Math.PI/2,false);
    sh.lineTo(-hw+k,hh);sh.absarc(-hw+k,hh-k,k,Math.PI/2,Math.PI,false);
    sh.lineTo(-hw,-hh+k);sh.absarc(-hw+k,-hh+k,k,Math.PI,Math.PI*1.5,false);
    /* onde a reta encontra a curva o ponto sai duas vezes, às vezes com 1e-17 de diferença: a quina do three.js se perde nessa parede de tamanho zero e entorta o canto */
    var pts=sh.getPoints(2);return new THREE.Shape(pts.filter(function(p,i){return p.distanceTo(pts[(i+1)%pts.length])>1e-7}));
  }else{
    sh.moveTo(-hw+k,-hh);sh.lineTo(hw-k,-hh);sh.lineTo(hw,-hh+k);sh.lineTo(hw,hh-k);
    sh.lineTo(hw-k,hh);sh.lineTo(-hw+k,hh);sh.lineTo(-hw,hh-k);sh.lineTo(-hw,-hh+k);sh.closePath();
  }
  return sh;
}
function chamferBox(w,h,d,c,soft){
  c=Math.min(c,Math.min(w,h,d)/2-1e-4);
  if(!(c>=.0015))return new THREE.BoxGeometry(w,h,d);
  var g=new THREE.ExtrudeGeometry(roundShape(w/2-c,h/2-c,c,soft),{depth:d-2*c,bevelEnabled:true,bevelThickness:c,bevelSize:c,bevelOffset:0,bevelSegments:soft?2:1,steps:1,curveSegments:soft?2:1});
  g.translate(0,0,-(d/2-c));
  return soft?crease(g,35):g;
}
function organicFoliageGeo(radius,height,depth,seed,lados){
  var g=new THREE.BufferGeometry(),v=[],idx=[],n=Math.max(12,Math.min(28,Math.round((lados||12)*1.35))),levels=[0,.22,.58,1],
    radii=[.12,.72,1,.9],ys=[height*.5,height*.22,-height*.12,-height*.5];
  function jitter(i,k){return 1+.20*Math.sin(i*2.41+seed*1.7+k*1.9)+.12*Math.cos(i*4.13+seed+k)+.06*Math.sin(i*7.1+seed*k)}
  var rings=[];
  for(var k=0;k<levels.length;k++){
    var ring=[];
    for(var i=0;i<n;i++){
      var a=i/n*Math.PI*2+seed*.13,rr=radius*radii[k]*jitter(i,k), yy=ys[k]+Math.sin(i*1.73+seed)*height*.07+Math.cos(i*2.9+seed)*height*.025;
      ring.push(v.length/3);v.push(Math.cos(a)*rr+Math.sin(seed*1.3+k*1.7)*radius*.12*k,yy,Math.sin(a)*rr*depth+Math.cos(seed*.9+k)*radius*.1*k);
    }
    rings.push(ring);
  }
  for(var k=0;k<rings.length-1;k++)for(var i=0;i<n;i++){
    var a=rings[k][i],b=rings[k][(i+1)%n],c=rings[k+1][(i+1)%n],d=rings[k+1][i];
    idx.push(a,b,d,b,c,d);
  }
  // Close the upper tip and underside with a shallow irregular center.
  var top=v.length/3;v.push(0,height*.5+height*.06,0);
  for(var i=0;i<n;i++)idx.push(top,rings[0][(i+1)%n],rings[0][i]);
  var bottom=v.length/3;v.push(0,-height*.5,0);
  for(var i=0;i<n;i++)idx.push(bottom,rings[3][i],rings[3][(i+1)%n]);
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function organicBlobGeo(rx,ry,rz,seed,lados,facetado){
  var facet=!!facetado,g=new THREE.IcosahedronGeometry(1,facet?Math.max(1,Math.min(2,Math.round(lados/12))):Math.max(2,Math.min(6,Math.round(lados/3))));
  var p=g.attributes.position,am=facet?1:.6;
  for(var i=0;i<p.count;i++){
    var x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+am*(.12*Math.sin(x*8+seed)*Math.cos(z*7-seed)+.07*Math.sin(y*11+seed*2));
    p.setXYZ(i,x*rx*f,y*ry*f,z*rz*f);
  }
  if(facet){g.computeVertexNormals();return g}
  // sombreamento contínuo: solda vértices coincidentes (a icosfera vem sem índice) e recalcula normais
  var map={},V=[],I=[];
  for(var j=0;j<p.count;j++){
    var k=Math.round(p.getX(j)*1e5)+','+Math.round(p.getY(j)*1e5)+','+Math.round(p.getZ(j)*1e5);
    if(map[k]==null){map[k]=V.length/3;V.push(p.getX(j),p.getY(j),p.getZ(j))}
    I.push(map[k]);
  }
  g.dispose();var o=new THREE.BufferGeometry();
  o.setAttribute('position',new THREE.Float32BufferAttribute(V,3));o.setIndex(I);o.computeVertexNormals();return o;
}
/* Peça "massa": união suave (smooth-min) de bolas (redondas ou achatadas) e tubos afunilados (retos ou curvos), extraída por surface nets numa grade.
   Cada forma pode ter a sua "fusao" (músculo derrete no corpo, dobra e pálpebra ficam marcadas) e o seu "detalhe" (malha mais fina só em volta dela). Malha indexada e fechada, normais pelo gradiente do campo.
   Cache por parâmetros (applySpec refaz tudo a cada edição). */
var MASSA_ALVO=2000,MASSA_EIXO=96,MASSA_DETALHE=12,MASSA_NOS=6e6,MASSA_FORMAS=96,massaCache={},massaKeys=[];
/* Devolve formas {k: fusão ou null, lados: [[pedaço,...], ...]}: um lado, ou dois quando a simetria espelha.
   Pedaço: {a,b} = cápsula de [x,y,z,raio] a [x,y,z,raio]; {c,r,m} = elipsoide com centro, raios e giro (linhas da matriz inversa). */
function massaForms(p){
  var sim=p.simetria==null||p.simetria===false?-1:'xyz'.indexOf(p.simetria===true?'x':String(p.simetria)||'?');
  if(p.simetria!=null&&p.simetria!==false&&sim<0)throw new Error('"simetria" da massa tem que ser "x", "y" ou "z"');
  function nums(a,n,nm,oque){
    if(!Array.isArray(a)||a.length<n)throw new Error(nm+' precisa ter '+oque);
    var q=a.slice(0,n).map(Number);if(!q.every(isFinite))throw new Error(nm+' tem valor que não é número');return q;
  }
  function pt(a,nm){var q=nums(a,4,nm,'[x,y,z,raio]');if(!(q[3]>0))throw new Error(nm+' precisa de raio maior que zero');return q}
  function forma(o,pedacos){
    var k=o&&!Array.isArray(o)&&o.fusao!=null?Math.max(0,num(o.fusao,0)):null,F={k:k,fino:o&&!Array.isArray(o)?Math.max(1,Math.min(8,num(o.detalhe,1))):1,lados:[pedacos]};
    if(sim>=0){
      var vira=function(v){v=v.slice();v[sim]=-v[sim];return v},
        outro=pedacos.map(function(f){return f.m?{c:vira(f.c),r:f.r,m:f.m.map(function(l,i){return l.map(function(v,j){return (i===sim)!==(j===sim)?-v:v})})}:{a:vira(f.a),b:vira(f.b),cone:f.cone}}),
        igual=pedacos.every(function(f,i){var g=outro[i],A=f.m?f.c.concat(f.m[0],f.m[1],f.m[2]):f.a.concat(f.b),B=f.m?g.c.concat(g.m[0],g.m[1],g.m[2]):g.a.concat(g.b);return A.every(function(v,j){return Math.abs(v-B[j])<1e-6})});
      if(!igual)F.lados.push(outro);/* forma no meio do corpo não dobra */
    }
    return F;
  }
  function lista(src,rotulo){
    var F=[],bo=src&&src.bolas,tu=src&&src.tubos;
    if(bo!=null&&!Array.isArray(bo))throw new Error(rotulo+'"bolas" precisa ser uma lista de [x,y,z,raio]');
    if(tu!=null&&!Array.isArray(tu))throw new Error(rotulo+'"tubos" precisa ser uma lista de [[x,y,z,raio],[x,y,z,raio]]');
    (bo||[]).forEach(function(b,i){
      var nm=rotulo+'bola '+(i+1),q;
      if(!b||typeof b!=='object'||Array.isArray(b)){q=pt(b,nm);F.push(forma(b,[{a:q,b:q}]));return}
      var c=nums(b.pos||[0,0,0],3,nm,'"pos":[x,y,z]');
      if(!Array.isArray(b.raio)){q=pt(c.concat(b.raio),nm);F.push(forma(b,[{a:q,b:q}]));return}
      var r=nums(b.raio,3,nm,'"raio":[rx,ry,rz]');if(!r.every(function(v){return v>0}))throw new Error(nm+' precisa de raio maior que zero');
      var t=arr3(b.rot,0),e=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(t[0]),rad(t[1]),rad(t[2]))).elements;
      F.push(forma(b,[{c:c,r:r,m:[[e[0],e[1],e[2]],[e[4],e[5],e[6]],[e[8],e[9],e[10]]]}]));
    });
    (tu||[]).forEach(function(t,i){
      var nm=rotulo+'tubo '+(i+1),l=t&&!Array.isArray(t)?t.pontos:t;
      if(!Array.isArray(l)||l.length<2)throw new Error(nm+' precisa de dois pontos [x,y,z,raio] ou mais');
      if(l.length>16)throw new Error(nm+' tem pontos demais (máx. 16)');
      var P=l.map(function(a,j){return pt(a,nm+' ponto '+(j+1))}),R=[];
      if(P.length>2){/* curva suave pelos pontos, com o raio indo junto */
        var cv=new THREE.CatmullRomCurve3(P.map(function(q){return new THREE.Vector3(q[0],q[1],q[2])}),false,'centripetal'),n=(P.length-1)*8,Q=[],dr=P.map(function(q,j){if(!j||j===P.length-1)return 0;var a=q[3]-P[j-1][3],b=P[j+1][3]-q[3];return a*b>0?2*a*b/(a+b):0});
        dr[0]=P[1][3]-P[0][3];dr[P.length-1]=P[P.length-1][3]-P[P.length-2][3];/* o raio nunca passa do que foi pedido nos pontos */
        for(var j=0;j<=n;j++){var u=j/8,a=Math.min(P.length-2,Math.floor(u)),f=u-a,g=1-f,v=cv.getPoint(j/n);Q.push([v.x,v.y,v.z,P[a][3]*g*g*(1+2*f)+dr[a]*f*g*g+P[a+1][3]*f*f*(3-2*f)-dr[a+1]*f*f*g])}
        P=Q;
      }
      for(var s=1;s<P.length;s++)R.push(l.length>2?{a:P[s-1],b:P[s],cone:1}:{a:P[s-1],b:P[s]});
      F.push(forma(t,R));
    });
    return F;
  }
  var F=lista(p,''),S=p.subtrair?lista(p.subtrair,'subtrair: '):[];
  if(!F.length)throw new Error('"massa" precisa de "bolas" e/ou "tubos"');
  if(F.length+S.length>MASSA_FORMAS)throw new Error('formas demais na massa (máx. '+MASSA_FORMAS+', contando as de subtrair)');
  F.sub=S;return F;
}
function massaGeo(p){
  var fu=Math.max(0,num(p.fusao,.05)),de=Math.max(.25,Math.min(MASSA_DETALHE,num(p.detalhe,1))),F=massaForms(p);
  var key=JSON.stringify([F,F.sub,fu,de]),hit=massaCache[key];
  if(!hit){
    hit=massaBuild(F,fu,de);massaCache[key]=hit;massaKeys.push(key);
    if(massaKeys.length>24)delete massaCache[massaKeys.shift()];
  }
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(hit.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(hit.N,3));g.setIndex(new THREE.BufferAttribute(hit.I,1));
  g.userData.aviso=hit.aviso;return g;
}
function massaDist(f,x,y,z){
  if(f.m){
    var c=f.c,r=f.r,m=f.m,px=x-c[0],py=y-c[1],pz=z-c[2],
      u=(m[0][0]*px+m[0][1]*py+m[0][2]*pz)/r[0],v=(m[1][0]*px+m[1][1]*py+m[1][2]*pz)/r[1],w=(m[2][0]*px+m[2][1]*py+m[2][2]*pz)/r[2],
      k0=Math.sqrt(u*u+v*v+w*w),k1=Math.sqrt(u*u/(r[0]*r[0])+v*v/(r[1]*r[1])+w*w/(r[2]*r[2]));
    return k1<1e-9?-Math.min(r[0],r[1],r[2]):k0*(k0-1)/k1;
  }
  var A=f.a,B=f.b,dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],l2=dx*dx+dy*dy+dz*dz,t=0;
  if(f.cone&&l2>1e-12){/* cone tangente às duas pontas: na cápsula simples cada emenda da curva vira um anel */
    var rr=A[3]-B[3],a2=l2-rr*rr,ax=x-A[0],ay=y-A[1],az=z-A[2],h=ax*dx+ay*dy+az*dz,q=h-l2;
    if(a2<=0)return Math.min(Math.sqrt(ax*ax+ay*ay+az*az)-A[3],Math.hypot(x-B[0],y-B[1],z-B[2])-B[3]);
    var x2=Math.max(0,(ax*ax+ay*ay+az*az)*l2-h*h)*l2,y2=h*h*l2,z2=q*q*l2,k=(rr<0?-1:1)*rr*rr*x2;
    if((q<0?-1:1)*a2*z2>k)return Math.sqrt(x2+z2)/l2-B[3];
    if((h<0?-1:1)*a2*y2<k)return Math.sqrt(x2+y2)/l2-A[3];
    return (Math.sqrt(x2*a2/l2)+h*rr)/l2-A[3];
  }
  if(l2>1e-12){t=((x-A[0])*dx+(y-A[1])*dy+(z-A[2])*dz)/l2;t=t<0?0:t>1?1:t}
  var ex=x-A[0]-dx*t,ey=y-A[1]-dy*t,ez=z-A[2]-dz*t;
  return Math.sqrt(ex*ex+ey*ey+ez*ez)-(A[3]+(B[3]-A[3])*t);
}
function massaBuild(F,fu,de){
  var lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],area=0,kmax=fu;
  /* caixa e menor raio de cada forma: a grade só pergunta às formas que estão perto */
  F.concat(F.sub).forEach(function(f,i){
    if(f.k==null)f.k=fu;kmax=Math.max(kmax,f.k);f.min=1e9;
    f.lados.forEach(function(l){
      l.forEach(function(q){
        var j,e,L=0,rm,a=[0,0,0],b=[0,0,0];
        if(q.m){for(j=0;j<3;j++){e=Math.hypot(q.m[0][j]*q.r[0],q.m[1][j]*q.r[1],q.m[2][j]*q.r[2]);a[j]=q.c[j]-e;b[j]=q.c[j]+e}
          f.min=Math.min(f.min,q.r[0],q.r[1],q.r[2]);rm=Math.sqrt((q.r[0]*q.r[1]+q.r[1]*q.r[2]+q.r[0]*q.r[2])/3)}
        else{for(j=0;j<3;j++){a[j]=Math.min(q.a[j]-q.a[3],q.b[j]-q.b[3]);b[j]=Math.max(q.a[j]+q.a[3],q.b[j]+q.b[3])}
          f.min=Math.min(f.min,q.a[3],q.b[3]);rm=Math.max(q.a[3],q.b[3]);L=Math.hypot(q.a[0]-q.b[0],q.a[1]-q.b[1],q.a[2]-q.b[2])}
        q.cx=[a,b];
        if(i<F.length){area+=(l.length>1?0:4*Math.PI*rm*rm)+2*Math.PI*rm*L;for(j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],b[j])}}
      });
    });
  });
  var D=[0,1,2].map(function(j){return hi[j]-lo[j]+2*kmax}),alvo=MASSA_ALVO*de,
    hmin=Math.max(Math.max(D[0],D[1],D[2])/(MASSA_EIXO*Math.max(1,Math.sqrt(de))),Math.cbrt(D[0]*D[1]*D[2]/MASSA_NOS),1e-4),
    h=Math.max(Math.sqrt(1.2*area/alvo),hmin),res=massaMesh(F,lo,hi,h,kmax);
  for(var v=0;v<3;v++){
    var tris=res.I.length/3,h2=Math.max(h*Math.sqrt(tris/alvo),hmin);
    if(!tris||tris<=alvo*1.35&&tris>=alvo*.7||Math.abs(h2-h)<=h*.03)break;
    h=h2;res=massaMesh(F,lo,hi,h,kmax);
  }
  return F.concat(F.sub).some(function(f){return f.fino>1})?massaMesh(F,lo,hi,h,kmax,true):res;
}
/* detalhe da forma vira quantas vezes a célula se parte: 1, 2, 4 ou 8 */
function massaPassos(d){return Math.pow(2,Math.round(Math.log(d)/Math.LN2))}
function massaMesh(F,lo,hi,h,kmax,refina){
  var i,fina=1e9,engorda=0;
  /* forma mais fina que a grade engrossa sozinha, sem inchar o resto do corpo */
  F.forEach(function(f){f.mais=Math.max(0,h*.62/(refina?massaPassos(f.fino):1)-f.min);if(f.mais>0){fina=Math.min(fina,f.min);engorda=Math.max(engorda,f.mais)}});
  F.sub.forEach(function(f){f.mais=0});
  var pad=2*h+kmax*.5+engorda;
  var o=[lo[0]-pad,lo[1]-pad,lo[2]-pad],n=[0,1,2].map(function(a){return Math.max(4,Math.ceil((hi[a]+pad-o[a])/h)+1)});
  var nx=n[0],ny=n[1],nz=n[2],sy=nx,sz=nx*ny,val=new Float32Array(nx*ny*nz),x,y,z;
  /* blocos de 8 nós: pedaço cuja caixa está longe não muda a superfície ali */
  var BL=8,bx=Math.ceil(nx/BL),by=Math.ceil(ny/BL),bz=Math.ceil(nz/BL),perto=kmax+3*h+engorda,blocos=new Array(bx*by*bz);
  function filtra(L,a,b){
    var R=[];
    L.forEach(function(f){
      var l=[],raio=perto+f.k;
      f.lados.forEach(function(P){P=P.filter(function(q){for(var s=0,j=0;j<3;j++){var d=Math.max(0,q.cx[0][j]-b[j],a[j]-q.cx[1][j]);s+=d*d}return s<=raio*raio});if(P.length)l.push(P)});
      if(l.length)R.push({k:f.k,de:f,lados:l});
    });
    return R;
  }
  for(z=0;z<bz;z++)for(y=0;y<by;y++)for(x=0;x<bx;x++){
    var a=[o[0]+x*BL*h,o[1]+y*BL*h,o[2]+z*BL*h],b=a.map(function(v){return v+BL*h}),l=filtra(F,a,b);
    blocos[x+y*bx+z*bx*by]=l.length?{f:l,s:filtra(F.sub,a,b)}:null;
  }
  function valor(f,x,y,z){
    var r=1e9,L=f.lados;
    for(var q=0;q<L.length;q++){
      var s=1e9,P=L[q];for(var j=0;j<P.length;j++){var d=massaDist(P[j],x,y,z);if(d<s)s=d}
      if(q===0||f.k<=0)r=Math.min(r,s);else{var g=Math.max(f.k-Math.abs(r-s),0)/f.k;r=Math.min(r,s)-g*g*f.k*.25}/* o par se junta antes: os dois lados saem iguais */
    }
    return r-f.de.mais;
  }
  function campo(B,x,y,z){
    if(!B)return 1e9;
    var d=1e9,q,s,g,k,L=B.f;
    for(q=0;q<L.length;q++){s=valor(L[q],x,y,z);k=L[q].k;if(q===0||k<=0)d=Math.min(d,s);else{g=Math.max(k-Math.abs(d-s),0)/k;d=Math.min(d,s)-g*g*k*.25}}
    /* subtrair: o negativo da forma vira parede da cavidade; a fusao arredonda a boca do corte */
    for(L=B.s,q=0;q<L.length;q++){s=-valor(L[q],x,y,z);k=L[q].k;if(k<=0)d=Math.max(d,s);else{g=Math.max(k-Math.abs(d-s),0)/k;d=Math.max(d,s)+g*g*k*.25}}
    return d;
  }
  function bloco(x,y,z){return blocos[(x/BL|0)+(y/BL|0)*bx+(z/BL|0)*bx*by]}
  for(z=0;z<nz;z++)for(y=0;y<ny;y++)for(x=0;x<nx;x++)val[x+y*sy+z*sz]=campo(bloco(x,y,z),o[0]+x*h,o[1]+y*h,o[2]+z*h);
  var P=[],V=[],H=null,I=[],finas=refina?F.concat(F.sub).filter(function(f){return f.fino>1}):[];
  if(finas.length){
    /* Forma com "detalhe": a célula da grade em volta dela se divide em 8, e de novo, até o tamanho pedido. Cada aresta mínima que cruza a superfície liga
       as células em volta, de qualquer tamanho; a ligação é a mesma vista dos dois lados, então a malha sai fechada na passagem do grosso pro fino. */
    var N=1;finas.forEach(function(f){N=Math.max(N,massaPassos(f.fino))});
    var u=h/N,X=(nx-1)*N+1,Y=(ny-1)*N+1,chave=function(x,y,z){return x+X*(y+Y*z)},divide={},valores=new Map(),folhas=new Map(),soma=[],quads=[],feitas=new Set(),partidas=[];
    for(i=N;i>1;i/=2)divide[i]=new Set();
    var alvos=[];finas.forEach(function(f){f.lados.forEach(function(l){alvos.push({l:l,fim:N/massaPassos(f.fino),mais:f.mais,alcance:f.k*.5+h/massaPassos(f.fino)*2})})});
    var perto1=function(x,y,z,t,raio){return alvos.some(function(q){
      if(t<=q.fim)return false;var a=q.alcance+raio+q.mais;
      return q.l.some(function(p){var c=p.cx;return x>c[0][0]-a&&x<c[1][0]+a&&y>c[0][1]-a&&y<c[1][1]+a&&z>c[0][2]-a&&z<c[1][2]+a&&Math.abs(massaDist(p,x,y,z))<a})})};
    var parte=function(x,y,z,t){
      if(t<2)return;var m=t*u/2,px=o[0]+x*u+m,py=o[1]+y*u+m,pz=o[2]+z*u+m,raio=m*1.75;
      if(!perto1(px,py,pz,t,raio)||Math.abs(campo(bloco(x/N,y/N,z/N),px,py,pz))>raio*2.5)return;
      divide[t].add(chave(x,y,z));partidas.push([x,y,z,t]);var d=t/2;
      for(var q=0;q<8;q++)parte(x+(q&1?d:0),y+(q&2?d:0),z+(q&4?d:0),d);
    };
    for(z=0;z<nz-1;z++)for(y=0;y<ny-1;y++)for(x=0;x<nx-1;x++)if(bloco(x,y,z))parte(x*N,y*N,z*N,N);
    var no=function(x,y,z){
      if(x%N===0&&y%N===0&&z%N===0)return val[x/N+y/N*sy+z/N*sz];
      var k=chave(x,y,z),v=valores.get(k);if(v===undefined){v=campo(bloco(x/N,y/N,z/N),o[0]+x*u,o[1]+y*u,o[2]+z*u);valores.set(k,v)}return v;
    };
    /* menor célula que contém o cubinho [x,y,z] da grade mais fina */
    var folha=function(x,y,z){
      var t=N,a=x-x%N,b=y-y%N,c=z-z%N;
      while(t>1&&divide[t].has(chave(a,b,c))){t/=2;a=x-x%t;b=y-y%t;c=z-z%t}
      var k=chave(a,b,c),v=folhas.get(k);if(v===undefined){v=soma.length;folhas.set(k,v);soma.push([0,0,0,0,t,a,b,c])}return v;
    };
    var VOLTA=[[[0,-1,-1],[0,0,-1],[0,0,0],[0,-1,0]],[[-1,0,-1],[-1,0,0],[0,0,0],[0,0,-1]],[[-1,-1,0],[0,-1,0],[0,0,0],[-1,0,0]]];
    var aresta=function(x,y,z,e,t){
      var w=VOLTA[e],q;
      if(t>1)for(q=0;q<4;q++)if(divide[t].has(chave(x+w[q][0]*t,y+w[q][1]*t,z+w[q][2]*t))){var d=t/2;aresta(x,y,z,e,d);aresta(x+(e===0?d:0),y+(e===1?d:0),z+(e===2?d:0),e,d);return}
      var v0=no(x,y,z),v1=no(x+(e===0?t:0),y+(e===1?t:0),z+(e===2?t:0));if((v0<0)===(v1<0))return;
      var f=v0/(v0-v1)*t,c=w.map(function(g){return folha(x+g[0],y+g[1],z+g[2])});
      c.forEach(function(k,j){if(c.indexOf(k)!==j)return;var s=soma[k];s[0]+=x+(e===0?f:0);s[1]+=y+(e===1?f:0);s[2]+=z+(e===2?f:0);s[3]++});
      quads.push(v0<0?c:[c[0],c[3],c[2],c[1]]);
    };
    for(z=1;z<nz-1;z++)for(y=1;y<ny-1;y++)for(x=1;x<nx-1;x++)if(bloco(x,y,z))for(i=0;i<3;i++)aresta(x*N,y*N,z*N,i,N);
    /* arestas que nasceram dentro e nas faces das células divididas */
    partidas.forEach(function(c){
      var d=c[3]/2;
      for(var e=0;e<3;e++)for(var a=0;a<3;a++)for(var b=0;b<3;b++){
        if(a!==1&&b!==1)continue;
        for(var g=0;g<2;g++){
          var x=c[0]+d*(e===0?g:a),y=c[1]+d*(e===1?g:e===0?a:b),z=c[2]+d*(e===2?g:b),k=chave(x,y,z)*3+e;
          if(feitas.has(k))continue;feitas.add(k);aresta(x,y,z,e,d);
        }
      }
    });
    H=[];soma.forEach(function(s){P.push(o[0]+s[0]/s[3]*u,o[1]+s[1]/s[3]*u,o[2]+s[2]/s[3]*u);V.push(bloco(s[5]/N,s[6]/N,s[7]/N));H.push(s[4]*u)});
    quads.forEach(function(c){
      var r=c.filter(function(k,j){return c.indexOf(k)===j});
      if(r.length===3)I.push(r[0],r[1],r[2]);
      else if(r.length===4){var q=function(a,b){return Math.pow(P[a*3]-P[b*3],2)+Math.pow(P[a*3+1]-P[b*3+1],2)+Math.pow(P[a*3+2]-P[b*3+2],2)};if(q(r[0],r[2])<=q(r[1],r[3]))I.push(r[0],r[1],r[2],r[0],r[2],r[3]);else I.push(r[0],r[1],r[3],r[1],r[2],r[3])}
    });
  }else{
  var cell=new Int32Array((nx-1)*(ny-1)*(nz-1)).fill(-1),cx=nx-1,cy=ny-1;
  var cor=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],ed=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(z=0;z<nz-1;z++)for(y=0;y<ny-1;y++)for(x=0;x<nx-1;x++){
    var v=[],m=0,e;
    for(e=0;e<8;e++){var c=cor[e];v.push(val[x+c[0]+(y+c[1])*sy+(z+c[2])*sz]);if(v[e]<0)m++}
    if(m===0||m===8)continue;
    var sum=[0,0,0],cnt=0;
    for(e=0;e<12;e++){
      var a0=ed[e][0],a1=ed[e][1];
      if((v[a0]<0)===(v[a1]<0))continue;
      var t=v[a0]/(v[a0]-v[a1]);cnt++;
      for(var d=0;d<3;d++)sum[d]+=cor[a0][d]+(cor[a1][d]-cor[a0][d])*t;
    }
    cell[x+y*cx+z*cx*cy]=P.length/3;V.push(bloco(x,y,z));
    P.push(o[0]+(x+sum[0]/cnt)*h,o[1]+(y+sum[1]/cnt)*h,o[2]+(z+sum[2]/cnt)*h);
  }
  function C(x,y,z){return cell[x+y*cx+z*cx*cy]}
  function quad(a,b,c,d,flip){
    // diagonal mais curta
    var pa=a*3,pb=b*3,pc=c*3,pd=d*3,l1=Math.pow(P[pa]-P[pc],2)+Math.pow(P[pa+1]-P[pc+1],2)+Math.pow(P[pa+2]-P[pc+2],2),l2=Math.pow(P[pb]-P[pd],2)+Math.pow(P[pb+1]-P[pd+1],2)+Math.pow(P[pb+2]-P[pd+2],2);
    if(flip){var t=b;b=d;d=t}
    if(l1<=l2)I.push(a,b,c,a,c,d);else I.push(a,b,d,b,c,d);
  }
  for(z=1;z<nz-1;z++)for(y=1;y<ny-1;y++)for(x=1;x<nx-1;x++){
    var s0=val[x+y*sy+z*sz]<0;
    if(s0!==(val[x+1+y*sy+z*sz]<0))quad(C(x,y-1,z-1),C(x,y,z-1),C(x,y,z),C(x,y-1,z),!s0);
    if(s0!==(val[x+(y+1)*sy+z*sz]<0))quad(C(x-1,y,z-1),C(x-1,y,z),C(x,y,z),C(x,y,z-1),!s0);
    if(s0!==(val[x+y*sy+(z+1)*sz]<0))quad(C(x-1,y-1,z),C(x,y-1,z),C(x,y,z),C(x-1,y,z),!s0);
  }
  }
  // normais pelo gradiente do campo, vértice projetado na superfície (um passo de Newton)
  var nP=P.length/3,N=new Float32Array(nP*3),eps=h*.35;
  for(i=0;i<nP;i++){
    var px=P[i*3],py=P[i*3+1],pz=P[i*3+2],B=V[i],hv=H?H[i]:h,gx,gy,gz,gl;eps=hv*.35;
    for(var it=0;it<2;it++){
      gx=campo(B,px+eps,py,pz)-campo(B,px-eps,py,pz);gy=campo(B,px,py+eps,pz)-campo(B,px,py-eps,pz);gz=campo(B,px,py,pz+eps)-campo(B,px,py,pz-eps);
      gl=Math.sqrt(gx*gx+gy*gy+gz*gz)||1;
      if(it===0){var st=Math.max(-hv*.5,Math.min(hv*.5,campo(B,px,py,pz)));px-=st*gx/gl;py-=st*gy/gl;pz-=st*gz/gl}
    }
    P[i*3]=px;P[i*3+1]=py;P[i*3+2]=pz;N[i*3]=gx/gl;N[i*3+1]=gy/gl;N[i*3+2]=gz/gl;
  }
  return {P:new Float32Array(P),N:N,I:new Uint32Array(I),aviso:engorda>0?'massa com forma mais fina que a resolução ('+(fina*2000).toFixed(1).replace('.',',')+' mm de espessura): engrossei só ela pra não sumir. Aumente "detalhe" ou engrosse a forma.':null};
}
/* arred: raio da quina em metros, um número pra todas ou uma lista por ponto (0 = quina viva). O raio nunca passa de 45% dos lados vizinhos. */
function freeContourGeo(points,depth,arred){
  if(!Array.isArray(points)||points.length<3)throw new Error('contorno precisa de pelo menos 3 pontos [x,y]');
  var P=points.map(function(q){var x=Number(q[0]),y=Number(q[1]);if(!isFinite(x)||!isFinite(y))throw new Error('ponto inválido no contorno');return new THREE.Vector2(x,y)}),n=P.length,sh=new THREE.Shape(),algum=false;
  P.forEach(function(B,i){
    var A=P[(i+n-1)%n],C=P[(i+1)%n],la=A.distanceTo(B),lc=C.distanceTo(B),r=Array.isArray(arred)?num(arred[i],0):num(arred,0),k=Math.min(Math.max(0,r),la*.45,lc*.45);
    if(!(k>1e-5)){if(i===0)sh.moveTo(B.x,B.y);else sh.lineTo(B.x,B.y);return}
    algum=true;var p1=B.clone().lerp(A,k/la),p2=B.clone().lerp(C,k/lc);if(i===0)sh.moveTo(p1.x,p1.y);else sh.lineTo(p1.x,p1.y);sh.quadraticCurveTo(B.x,B.y,p2.x,p2.y);
  });
  sh.closePath();
  var d=Math.max(.0002,Math.abs(Number(depth)||.04)),g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false,steps:1,curveSegments:algum?6:2});g.translate(0,0,-d/2);return g;
}
function leafGeo(w,h,bend){
  var sh=new THREE.Shape();sh.moveTo(0,-h/2);sh.bezierCurveTo(w*.65,-h*.28,w*.65,h*.2,0,h/2);sh.bezierCurveTo(-w*.65,h*.2,-w*.65,-h*.28,0,-h/2);sh.closePath();
  var g=new THREE.ExtrudeGeometry(sh,{depth:Math.max(.002,w*.035),bevelEnabled:false,curveSegments:5});g.translate(0,0,-Math.max(.001,w*.0175));
  if(bend){var q=g.attributes.position;for(var i=0;i<q.count;i++){var y=q.getY(i);q.setZ(i,q.getZ(i)+bend*y*y/h)}g.computeVertexNormals()}
  return g;
}
/* ---------- geometria procedural reutilizável (Fase 2) ---------- */
function rng(seed){var a=(Math.floor(num(seed,1)*1000)>>>0)||1;return function(){a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function P3(a,nome){
  if(!Array.isArray(a)||a.length<2)throw new Error(nome+' precisa de pelo menos 2 pontos');
  return a.map(function(q){return new THREE.Vector3(num(q[0],0),num(q[1],0),num(q[2],0))});
}
function mergeGeos(gs){
  var P=[],N=[],I=[],o=0;
  var temM=gs.some(function(g){return g.attributes.uvm}),Q=[];
  gs.forEach(function(g){
    var p=g.attributes.position,n=g.attributes.normal,q=g.attributes.uvm;if(temM)for(var z=0;z<p.count;z++)q?Q.push(q.getX(z),q.getY(z),q.getZ(z),q.getW(z)):Q.push(0,0,0,-1);
    for(var i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i))}
    if(g.index)for(var k=0;k<g.index.count;k++)I.push(g.index.getX(k)+o);else for(var k2=0;k2<p.count;k2++)I.push(k2+o);
    o+=p.count;g.dispose();
  });
  var m=new THREE.BufferGeometry();
  m.setAttribute('position',new THREE.Float32BufferAttribute(P,3));m.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));m.setIndex(I);if(temM)m.setAttribute('uvm',new THREE.Float32BufferAttribute(Q,4));return m;
}
/* Tubo de raio variável ao longo de uma curva. rf(t)->raio, t em 0..1. Faces voltadas pra fora; tampas nas duas pontas. */
function tubeGeo(pts,rf,radial,o){
  o=o||{};
  var curve=new THREE.CatmullRomCurve3(pts,false,'centripetal'),seg=o.seg||Math.max(12,pts.length*8),fr=curve.computeFrenetFrames(seg,false),R=radial+1,V=[],I=[],ring=[],Mt=[],comp=curve.getLength(),pe=0;for(var k0=0;k0<=8;k0++)pe+=2*Math.PI*Math.max(.001,rf(k0/8))/9;
  for(var i=0;i<=seg;i++){
    var t=i/seg,c=curve.getPointAt(t),r=Math.max(.001,rf(t))*(1+(o.irr||0)*Math.sin(t*19+(o.seed||0))),n=fr.normals[i],b=fr.binormals[i];
    ring.push(c.clone());
    for(var j=0;j<=radial;j++){var a=j/radial*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
      Mt.push(t*comp,0,j/radial,pe);V.push(c.x+r*(ca*n.x+sa*b.x),c.y+r*(ca*n.y+sa*b.y),c.z+r*(ca*n.z+sa*b.z));
      if(i<seg&&j<radial){var q=i*R+j;I.push(q,q+1,q+R,q+1,q+R+1,q+R)}}
  }
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setIndex(I);g.computeVertexNormals();g.setAttribute('uvm',new THREE.Float32BufferAttribute(Mt,4));
  var caps=[];
  [0,seg].forEach(function(i){
    var cv=[],ci=[],c=ring[i];
    for(var j=0;j<=radial;j++){var k=(i*R+j)*3;cv.push(V[k],V[k+1],V[k+2])}
    cv.push(c.x,c.y,c.z);
    for(var j2=0;j2<radial;j2++){if(i===0)ci.push(R,j2+1,j2);else ci.push(R,j2,j2+1)}
    var cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(cv,3));cg.setIndex(ci);cg.computeVertexNormals();caps.push(cg);
  });
  return mergeGeos([g].concat(caps));
}
function growBranches(pts,r0,tip,o,seed,lados,out){
  var R=rng(seed),curve=new THREE.CatmullRomCurve3(pts,false,'centripetal'),n=Math.min(24,Math.max(1,Math.round(num(o.n,5)))),
    a0=num(o.inicio,.35),a1=num(o.fim,.92),L=num(o.comprimento,.5),rf=num(o.raio,.4),bend=num(o.curvatura,.25),spread=num(o.abertura,.6),subs=Math.min(4,Math.max(0,Math.round(num(o.subramos,0)))),rd=Math.max(5,Math.min(8,lados));
  function branch(P,d,len,r,depth){
    var up=new THREE.Vector3(0,bend*len,0),e=P.clone().addScaledVector(d,len).add(up),m=P.clone().addScaledVector(d,len*.5).addScaledVector(up,.4),c=new THREE.CatmullRomCurve3([P.clone(),m,e]);
    out.push(tubeGeo([P.clone(),m,e],function(u){return r*Math.pow(Math.max(.04,1-u),.8)},rd,{seg:6}));
    if(depth<1)for(var s=0;s<subs;s++){
      var u=.4+.5*s/Math.max(1,subs),Q=c.getPointAt(u),d2=d.clone().add(new THREE.Vector3(R()-.5,R()*.4,R()-.5).multiplyScalar(1.6)).normalize();
      branch(Q,d2,len*.55,r*.55*(1-u*.5),depth+1);
    }
  }
  for(var i=0;i<n;i++){
    var t=Math.min(1,a0+(a1-a0)*(n>1?i/(n-1):.5)+(R()-.5)*.05),P=curve.getPointAt(t),T=curve.getTangentAt(t),ang=i*2.399+R()*.8,
      d=new THREE.Vector3(Math.cos(ang)*spread,0,Math.sin(ang)*spread).add(T).normalize();
    branch(P,d,L*(1-t*.5)*(.75+R()*.5),r0*Math.pow(Math.max(.025,1-t),tip)*rf,0);
  }
}
function growRoots(p0,r0,o,seed,lados,out){
  var R=rng(seed+99),n=Math.min(12,Math.max(2,Math.round(num(o.n,5)))),L=num(o.comprimento,r0*6),rf=num(o.raio,.45),rd=Math.max(5,Math.min(8,lados));
  for(var i=0;i<n;i++){
    var a=i/n*Math.PI*2+R()*.9,dx=Math.cos(a),dz=Math.sin(a),len=L*(.7+R()*.6),
      pts=[[0,1.4,0],[.3,.6,0],[.65,.25,0],[1,.08,0]].map(function(q){return new THREE.Vector3(p0.x+dx*len*q[0]+dz*len*.08*q[0]*q[0],p0.y+r0*q[1],p0.z+dz*len*q[0]-dx*len*.08*q[0]*q[0])});
    out.push(tubeGeo(pts,function(u){return r0*rf*(1.5-u)*Math.max(.1,1-u*.85)},rd,{seg:8}));
  }
}
function trunkGeo(p,r0,lados,tip,seed){
  var pts=P3(p.pontos,'tronco'),out=[],fl=num(p.base_larga,.3);
  out.push(tubeGeo(pts,function(t){return r0*Math.pow(Math.max(.025,1-t),tip)*(1+fl*Math.exp(-t*9))},Math.max(5,Math.min(12,lados)),{irr:num(p.irregular,.035),seed:pts.length}));
  if(p.ramos)growBranches(pts,r0,tip,p.ramos,seed,lados,out);
  if(p.raizes)growRoots(pts[0],r0,p.raizes,seed,lados,out);
  return mergeGeos(out);
}
function curveGeo(p,r,lados){
  var pts=P3(p.pontos,'curva'),a=p.raios;
  return tubeGeo(pts,function(t){
    if(!Array.isArray(a)||!a.length)return r;if(a.length===1)return num(a[0],r);
    var x=t*(a.length-1),i=Math.min(a.length-2,Math.floor(x));return num(a[i],r)+(num(a[i+1],r)-num(a[i],r))*(x-i);
  },Math.max(5,Math.min(12,lados)),{});
}
/* Fita de seção retangular (largura w, espessura e) ao longo dos pontos: alça, cinto, cordão de crachá.
   Sem "virada" a largura fica perpendicular ao plano dos pontos (a fita abraça, como cinto); com "virada":[x,y,z] a face larga aponta pra lá (fita deitada). */
function strapGeo(p,w,e){
  var pts=P3(p.pontos,'cinta'),fecha=!!p.fechada&&pts.length>2,curve=new THREE.CatmullRomCurve3(pts,fecha,'centripetal'),seg=Math.min(400,Math.max(16,pts.length*10)),
    vir=Array.isArray(p.virada)?vec3(p.virada,[0,0,1]).normalize():null,pl=new THREE.Vector3(),fr=null;
  if(!vir){for(var i=0;i<pts.length;i++){var a=pts[i],b=pts[(i+1)%pts.length];pl.x+=(a.y-b.y)*(a.z+b.z);pl.y+=(a.z-b.z)*(a.x+b.x);pl.z+=(a.x-b.x)*(a.y+b.y)}
    if(pl.length()<1e-9)fr=curve.computeFrenetFrames(seg,fecha);else pl.normalize()}
  var C=[],W=[],N=[],last=null;
  for(var k=0;k<=seg;k++){
    var t=k/seg,c=curve.getPointAt(t),T=curve.getTangentAt(t).normalize(),wd,nd;
    if(vir){nd=vir.clone().addScaledVector(T,-vir.dot(T));if(nd.length()<1e-6)nd=last?last.n.clone():new THREE.Vector3().crossVectors(T,new THREE.Vector3(0,1,0));nd.normalize();wd=new THREE.Vector3().crossVectors(T,nd).normalize()}
    else if(fr){wd=fr.binormals[k].clone();nd=fr.normals[k].clone()}
    else{wd=pl.clone().addScaledVector(T,-pl.dot(T));if(wd.length()<1e-6)wd=last?last.w.clone():new THREE.Vector3(0,1,0);wd.normalize();nd=new THREE.Vector3().crossVectors(wd,T).normalize()}
    last={w:wd,n:nd};C.push(c);W.push(wd.multiplyScalar(w/2));N.push(nd.multiplyScalar(e/2));
  }
  /* 4 faces com vértices próprios: quina viva na borda da fita, liso no comprimento */
  var cant=[[1,1],[-1,1],[-1,-1],[1,-1]],out=[];
  for(var f=0;f<4;f++){
    var q0=cant[f],q1=cant[(f+1)%4],V=[],I=[],Mt=[],lc=curve.getLength(),larg=q0[1]===q1[1]?w:e;
    for(k=0;k<=seg;k++)[q0,q1].forEach(function(q){var v=C[k].clone().addScaledVector(W[k],q[0]).addScaledVector(N[k],q[1]);V.push(v.x,v.y,v.z);Mt.push(k/seg*lc,fecha?lc:0,q===q0?0:larg,0)});
    for(k=0;k<seg;k++){var o=k*2;I.push(o,o+2,o+1,o+1,o+2,o+3)}
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setIndex(I);g.computeVertexNormals();g.setAttribute('uvm',new THREE.Float32BufferAttribute(Mt,4));out.push(g);
  }
  if(!fecha)[0,seg].forEach(function(k){
    var V=[];cant.forEach(function(q){var v=C[k].clone().addScaledVector(W[k],q[0]).addScaledVector(N[k],q[1]);V.push(v.x,v.y,v.z)});
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setIndex(k?[0,2,1,0,3,2]:[0,1,2,0,2,3]);g.computeVertexNormals();out.push(g);
  });
  return mergeGeos(out);
}
/* Decalque: pixel art escrita em texto (paleta de letras + linhas), num plano fino virado pra +Z. "." é transparente (recortado, não mistura).
   A IA consegue escrever isso sem gerar bytes de imagem, e vira textura comum no GLB. */
var DECAL={};
function decalTex(p){
  if(p.imagem!=null){
    var src=String(p.imagem).trim();if(/^https?:/i.test(src))throw new Error('decalque: imagem por link só é baixada pelo servidor MCP; aqui cole o PNG como data:image/png;base64,...');
    if(DECAL[src])return DECAL[src];var im=readPng(fromB64(src),512),px0=new Uint8Array(im.w*im.h*4);
    for(var yy=0;yy<im.h;yy++)px0.set(im.rgba.subarray(yy*im.w*4,(yy+1)*im.w*4),(im.h-1-yy)*im.w*4);/* textura começa embaixo */
    var t0=new THREE.DataTexture(px0,im.w,im.h,THREE.RGBAFormat);t0.encoding=THREE.sRGBEncoding;t0.magFilter=t0.minFilter=p.nitido?THREE.NearestFilter:THREE.LinearFilter;t0.needsUpdate=true;
    return DECAL[src]={t:t0,w:im.w,h:im.h};
  }
  var pal=p.paleta&&typeof p.paleta==='object'?p.paleta:{},L=Array.isArray(p.pixels)?p.pixels.map(String):[];
  if(!L.length)throw new Error('decalque precisa de "imagem" (PNG) ou de "pixels": lista de linhas de texto, uma letra por pixel');
  var h=L.length,w=Math.max.apply(null,L.map(function(l){return l.length}));
  if(w>128||h>128)throw new Error('decalque aceita até 128 x 128 pixels (veio '+w+' x '+h+')');
  var cor={};Object.keys(pal).forEach(function(k){var c=parseHex(String(pal[k]));if(!c)throw new Error('decalque: cor "'+pal[k]+'" da letra "'+k+'" é inválida');var h=c.hex;cor[k.charAt(0)]=[parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16),Math.round(c.a*255)]});
  var key=JSON.stringify([cor,L,!!p.suave]);if(DECAL[key])return DECAL[key];
  var px=new Uint8Array(w*h*4);
  for(var r=0;r<h;r++)for(var x=0;x<w;x++){var ch=L[r].charAt(x)||'.',o=((h-1-r)*w+x)*4,c=cor[ch];
    if(ch==='.'||ch===' ')continue;if(!c)throw new Error('decalque: a letra "'+ch+'" (linha '+(r+1)+') não está na "paleta"');
    px[o]=c[0];px[o+1]=c[1];px[o+2]=c[2];px[o+3]=c[3]}
  var t=new THREE.DataTexture(px,w,h,THREE.RGBAFormat);t.encoding=THREE.sRGBEncoding;t.magFilter=t.minFilter=p.suave?THREE.LinearFilter:THREE.NearestFilter;t.needsUpdate=true;
  return DECAL[key]={t:t,w:w,h:h};
}
function rockGeo(rx,ry,rz,seed,irr,smooth){
  var g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,R=rng(seed),ph=[R()*6,R()*6,R()*6,R()*6];
  for(var i=0;i<p.count;i++){
    var x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+irr*(.55*Math.sin(x*2.1+ph[0])*Math.cos(z*1.9+ph[1])+.3*Math.sin(y*3.3+ph[2]+x*2)+.15*Math.sin((x+z)*5+ph[3])),yy=Math.max(y*ry*f,-ry*.55);
    p.setXYZ(i,x*rx*f,yy,z*rz*f);
  }
  g.computeVertexNormals();return smooth?crease(g,45):g;
}
function leafClusterGeo(w,h,n,seed,inc,bend){
  var R=rng(seed),out=[];n=Math.max(2,Math.min(40,Math.round(n)));
  for(var i=0;i<n;i++){
    var s=.8+R()*.4,g=leafGeo(w*s,h*s,bend);g.translate(0,h*s/2,0);
    g.rotateX(inc*(.55+R()*.6));g.rotateY(i/n*Math.PI*2+R()*.5);out.push(g);
  }
  return mergeGeos(out);
}
/* Caixa que afunila: base (w,d) e topo [w,d,dx,dz]. Com "parede" vira funil oco, aberto em cima e embaixo. */
function taperGeo(w,h,d,top,wall,ch){
  top=Array.isArray(top)?top:[];
  var pos=function(v,f){v=num(v,f);return Math.max(.002,v)},W=[w,pos(top[0],w*.6)],Dp=[d,pos(top[1],d*.6)],dx=num(top[2],0),dz=num(top[3],0),V=[];
  function ring(i,inset){
    var a=Math.max(.001,W[i]/2-inset),b=Math.max(.001,Dp[i]/2-inset),k=Math.min(Math.max(0,ch-inset*.6),a*.8,b*.8),x=i?dx:0,z=i?dz:0,y=i?h/2:-h/2;
    var c=ch>=.0015?[[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k],[-a+k,b]]:[[a,b],[a,-b],[-a,-b],[-a,b]];
    return c.map(function(q){return [q[0]+x,y,q[1]+z]});
  }
  function quad(a,b,c,e){V.push.apply(V,a.concat(b,c,a,c,e))}
  var B=ring(0,0),T=ring(1,0),n=B.length,i,j;
  var t=wall>0?Math.min(wall,Math.min(W[0],W[1],Dp[0],Dp[1])*.45):0,IB=t&&ring(0,t),IT=t&&ring(1,t);
  for(i=0;i<n;i++){
    j=(i+1)%n;quad(B[i],B[j],T[j],T[i]);
    if(t){quad(IB[j],IB[i],IT[i],IT[j]);quad(T[i],T[j],IT[j],IT[i]);quad(B[j],B[i],IB[i],IB[j])}
    else if(i>0&&i<n-1){V.push.apply(V,T[0].concat(T[i],T[j],B[0],B[j],B[i]))}
  }
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.computeVertexNormals();return g;
}
/* Moldura com furo em Z. Com "fundo" (espessura) fecha atrás e vira nicho/caixa aberta na frente. */
function frameGeo(w,h,d,wall,back,ch){
  wall=Math.min(Math.max(.002,wall),Math.min(w,h)*.45);var c=Math.min(ch,wall*.3,d*.3);if(!(c>=.0015))c=0;
  var sh=roundShape(w/2-c,h/2-c,c),a=w/2-wall+c,b=h/2-wall+c,hole=new THREE.Path();
  hole.moveTo(-a,-b);hole.lineTo(-a,b);hole.lineTo(a,b);hole.lineTo(a,-b);hole.closePath();sh.holes.push(hole);
  var g=new THREE.ExtrudeGeometry(sh,{depth:d-2*c,bevelEnabled:c>0,bevelThickness:c,bevelSize:c,bevelSegments:1,steps:1,curveSegments:1});
  g.translate(0,0,-(d/2-c));
  if(!(back>0))return g;
  back=Math.min(back,d*.8);var bk=new THREE.BoxGeometry(w-wall,h-wall,back);bk.translate(0,0,-d/2+c+back/2);
  return mergeGeos([g,bk]);
}
/* Caixa estufada: cada face arqueia no centro e fica presa nas bordas, como almofada entre as costuras.
   Vértices soldados nas arestas: a luz passa de uma face pra outra sem quina. */
function cushionGeo(w,h,d,puff){
  var N=8,H=[w/2,h/2,d/2],amp=Math.max(0,Math.min(1.5,puff))*Math.min(w,h,d)/2,ids={},V=[],I=[];
  for(var a=0;a<3;a++)for(var s=-1;s<2;s+=2){
    var b=(a+1)%3,c=(a+2)%3,at=function(i,j){
      var g=[0,0,0];g[a]=s>0?N:0;g[b]=i;g[c]=j;var k=g.join();if(ids[k]!=null)return ids[k];
      var u=i/N*2-1,v=j/N*2-1,p=[0,0,0];p[a]=s*(H[a]+amp*(1-u*u)*(1-v*v));p[b]=u*H[b];p[c]=v*H[c];
      V.push(p[0],p[1],p[2]);return ids[k]=V.length/3-1;
    };
    for(var i=0;i<N;i++)for(var j=0;j<N;j++){
      var q=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];
      if(s>0)I.push(q[0],q[1],q[2],q[0],q[2],q[3]);else I.push(q[0],q[2],q[1],q[0],q[3],q[2]);
    }
  }
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setIndex(I);g.computeVertexNormals();return g;
}
/* Engrenagem deitada (eixo Y, igual ao cilindro). */
function gearGeo(r,h,teeth,dente,furo){
  teeth=Math.max(5,Math.min(40,Math.round(teeth)));var ri=r-Math.min(Math.max(.001,dente),r*.6),st=Math.PI*2/teeth,sh=new THREE.Shape();
  for(var i=0;i<teeth;i++)[[-.3,ri],[-.17,r],[.17,r],[.3,ri]].forEach(function(q,k){
    var a=(i+q[0])*st,x=Math.cos(a)*q[1],y=Math.sin(a)*q[1];if(i||k)sh.lineTo(x,y);else sh.moveTo(x,y)});
  sh.closePath();
  if(furo>0){var ho=new THREE.Path();ho.absarc(0,0,Math.min(furo,ri*.9),0,Math.PI*2,true);sh.holes.push(ho)}
  var g=new THREE.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false,steps:1,curveSegments:6});
  g.translate(0,0,-h/2);g.rotateX(-Math.PI/2);return g;
}
/* Cópia espelhada no plano que passa pela origem do pai. Espelha a geometria em vez de usar escala negativa,
   que bagunça normais em vários importadores. */
function mirrorCopy(o,ax){
  var c=o.clone(true),k='xyz'.indexOf(ax),q=['x','y','z'];
  c.traverse(function(n){
    n.name+='_esp';n.userData.rep=(n.userData.rep||0)+1000;n.userData.esp=(n.userData.esp||'')+ax;
    n.position[ax]*=-1;
    var u=n.quaternion.clone();q.forEach(function(a){if(a!==ax)u[a]*=-1});n.quaternion.copy(u);
    if(!n.isMesh)return;
    var g=n.geometry.clone(),I=[],cn=g.index?g.index.count:g.attributes.position.count;
    ['position','normal'].forEach(function(nm){var at=g.attributes[nm];for(var i=0;i<at.count;i++)at.array[i*3+k]*=-1});
    for(var f=0;f<cn;f+=3)[0,2,1].forEach(function(d){I.push(g.index?g.index.getX(f+d):f+d)});
    g.setIndex(I);g.boundingBox=g.boundingSphere=null;n.geometry=g;
  });
  return c;
}
/* ---------- peça rachada: placas separadas por fendas, com um miolo aceso embaixo ---------- */
function polyArea(p){var a=0;for(var i=0,n=p.length;i<n;i++){var q=p[(i+1)%n];a+=p[i][0]*q[1]-q[0]*p[i][1]}return a/2}
function cleanPoly(p){
  p=p.filter(function(q,i){var a=p[(i+p.length-1)%p.length];return Math.hypot(q[0]-a[0],q[1]-a[1])>1e-5});
  return p.filter(function(q,i){var a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length];return Math.abs((q[0]-a[0])*(b[1]-q[1])-(q[1]-a[1])*(b[0]-q[0]))>1e-10});
}
/* Fica com o lado nx*x+ny*y<=c. Contorno côncavo pode sair em mais de um pedaço. */
function cutPoly(p,nx,ny,c,tudo){/* tudo=true guarda até lasca microscópica: na lâmina, descartar abriria uma fresta */
  var n=p.length,d=p.map(function(q){return q[0]*nx+q[1]*ny-c<=0}),L=[],X=[],out=[];
  if(d.every(Boolean))return [p];if(!d.some(Boolean))return [];
  p.forEach(function(q,i){
    var j=(i+1)%n,r=p[j];L.push({q:q});
    if(d[i]!==d[j]){var a=q[0]*nx+q[1]*ny-c,b=r[0]*nx+r[1]*ny-c,t=a/(a-b),x={q:[q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t],sai:d[i],cut:true,i:L.length};x.s=x.q[1]*nx-x.q[0]*ny;L.push(x);X.push(x)}
  });
  X.sort(function(a,b){return a.s-b.s});for(var k=0;k+1<X.length;k+=2){X[k].par=X[k+1];X[k+1].par=X[k]}
  X.forEach(function(x){
    if(x.sai||x.ok)return;var r=[],at=x,g=0;
    do{at.ok=true;r.push(at.q);var i=at.i;do{i=(i+1)%L.length;r.push(L[i].q)}while(!L[i].cut&&++g<9999);at=L[i].par}while(at&&!at.sai&&!at.ok&&++g<9999);
    r=tudo?r.filter(function(q,i){var a=r[(i+r.length-1)%r.length];return Math.hypot(q[0]-a[0],q[1]-a[1])>1e-9}):cleanPoly(r);if(r.length>2&&polyArea(r)>(tudo?0:1e-7))out.push(r);
  });
  return out;
}
/* Encolhe o contorno; se um canto não couber, tenta menos */
function insetPoly(p,e){
  for(var t=0;t<4;t++,e/=2){
    var n=p.length,r=p.map(function(q,i){
      var a=p[(i+n-1)%n],b=p[(i+1)%n],l=Math.hypot(q[0]-a[0],q[1]-a[1]),m=Math.hypot(b[0]-q[0],b[1]-q[1]),u=[-(q[1]-a[1])/l,(q[0]-a[0])/l],v=[-(b[1]-q[1])/m,(b[0]-q[0])/m],k=e/Math.max(.2,1+u[0]*v[0]+u[1]*v[1]);
      return [q[0]+(u[0]+v[0])*k,q[1]+(u[1]+v[1])*k];
    });
    if(polyArea(r)>0&&p.every(function(q,i){var j=(i+1)%n;return (p[j][0]-q[0])*(r[j][0]-r[i][0])+(p[j][1]-q[1])*(r[j][1]-r[i][1])>0}))return r;
  }
  return p;
}
function edgeDist(p,x,y){
  var m=1e9;for(var i=0,n=p.length;i<n;i++){var a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));m=Math.min(m,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy))}return m;
}
function crackedGeos(p,seed){
  var C=(Array.isArray(p.contorno)?p.contorno:[]).map(function(q){return [Number(q&&q[0]),Number(q&&q[1])]});
  if(C.length<3||C.some(function(q){return !isFinite(q[0])||!isFinite(q[1])}))throw new Error('rachada precisa de "contorno" com pelo menos 3 pontos [x,y]');
  if(polyArea(C)<0)C.reverse();C=cleanPoly(C);if(C.length<3||polyArea(C)<1e-6)throw new Error('contorno da rachada não tem área');
  var R=rng(seed),n=Math.max(2,Math.min(60,Math.round(num(p.placas,12)))),gap=Math.max(.001,Math.min(Math.sqrt(polyArea(C)/n)*.5,num(p.fenda,.012))),half=Math.max(.002,num(p.espessura,.05))/2,
    fio=Math.max(0,num(p.fio,0)),rel=clamp01(num(p.relevo,.3)),ch=Math.max(0,num(p.chanfro,.005)),xs=C.map(function(q){return q[0]}),ys=C.map(function(q){return q[1]}),x0=Math.min.apply(null,xs),y0=Math.min.apply(null,ys),w=Math.max.apply(null,xs)-x0,h=Math.max.apply(null,ys)-y0,pts=[];
  function inside(x,y){var r=false;for(var i=0,j=C.length-1;i<C.length;j=i++)if(C[i][1]>y!==C[j][1]>y&&x<(C[j][0]-C[i][0])*(y-C[i][1])/(C[j][1]-C[i][1])+C[i][0])r=!r;return r}
  /* cada centro novo é o mais afastado entre alguns sorteios: placas de tamanho parecido, sem ficar grade */
  for(var i=0;i<n;i++){var best=null,bd=-1;for(var k=0,g=0;k<8&&g<900;g++){var x=x0+R()*w,y=y0+R()*h;if(!inside(x,y))continue;k++;var dd=pts.reduce(function(m,q){return Math.min(m,Math.hypot(q[0]-x,q[1]-y))},1e9);if(dd>bd){bd=dd;best=[x,y]}}if(best)pts.push(best)}
  if(pts.length<2)throw new Error('contorno da rachada fino demais');
  function cells(shape,i,shift){
    return pts.reduce(function(ps,q,j){
      if(j===i)return ps;var a=pts[i],l=Math.hypot(q[0]-a[0],q[1]-a[1]),nx=(q[0]-a[0])/l,ny=(q[1]-a[1])/l,c=nx*(a[0]+q[0])/2+ny*(a[1]+q[1])/2-shift;
      return ps.reduce(function(r,o){return r.concat(cutPoly(o,nx,ny,c))},[]);
    },[shape]);
  }
  var z=function(q){return half*(fio?.14+.86*Math.min(1,edgeDist(C,q[0],q[1])/fio):1)};
  var V=[],M=[],U=[];
  function tri(o,u,a,b,c,ua,ub,uc){o.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);if(u)u.push(ua,.5,ub,.5,uc,.5)}
  /* tampa da frente e de trás; fz dá a altura e fu o calor de cada ponto */
  var v2=function(l){return l.map(function(q){return new THREE.Vector2(q[0],q[1])})};
  /* polígono com canto quase nulo perde triângulo na triangulação e deixaria um furo */
  function whole(l){return THREE.ShapeUtils.triangulateShape(v2(l),[]).length===l.length-2}
  function caps(o,u,poly,holes,fz,fu){
    var all=[].concat.apply(poly,holes);
    THREE.ShapeUtils.triangulateShape(v2(poly),holes.map(v2)).forEach(function(t){
      var a=all[t[0]],b=all[t[1]],c=all[t[2]];if(polyArea([a,b,c])<0){var s=b;b=c;c=s}
      var A=fu(a),B=fu(b),D=fu(c),za=fz(a),zb=fz(b),zc=fz(c);
      tri(o,u,[a[0],a[1],za],[b[0],b[1],zb],[c[0],c[1],zc],A,B,D);tri(o,u,[a[0],a[1],-za],[c[0],c[1],-zc],[b[0],b[1],-zb],A,D,B);
    });
  }
  function wall(o,u,a,b,za,zb,c,d,zc,zd){tri(o,u,[a[0],a[1],za],[b[0],b[1],zb],[d[0],d[1],zd],1,1,1);tri(o,u,[a[0],a[1],za],[d[0],d[1],zd],[c[0],c[1],zc],1,1,1)}
  var none=function(){return 0},C1=insetPoly(C,gap*.4),C2=insetPoly(C1,gap*.4);
  pts.forEach(function(_,i){
    var f=1+rel*(R()-.5);
    cells(C,i,gap/2).forEach(function(o){
      var b=ch>0?insetPoly(o,ch):o;if(b!==o&&!whole(b))b=o;var bev=b!==o,top=function(q){return z(q)*f},low=function(q){var t=top(q);return bev?t-Math.min(ch,t*.6):t};
      caps(V,null,b,[],top,none);
      o.forEach(function(q,k){var j=(k+1)%o.length,r=o[j];wall(V,null,q,r,-low(q),-low(r),q,r,low(q),low(r));
        if(bev){wall(V,null,q,r,low(q),low(r),b[k],b[j],top(b[k]),top(b[j]));wall(V,null,b[k],b[j],-top(b[k]),-top(b[j]),q,r,-low(q),-low(r))}});
    });
    /* miolo: o meio da fenda é a borda da célula (quente); debaixo da placa, frio */
    /* escondido (debaixo da placa ou no contorno) fica abaixo do ponto mais baixo que qualquer placa pode ter: assim nunca fura */
    var tm=half*(fio?.14:1)*(1-rel/2),zh=function(q){return z(q)*.72*(1-rel/2)},zc=Math.min(half*.72*(1-rel/2),(tm-(ch>0?Math.min(ch,tm*.6):0))*.95),
      zo=function(q){return edgeDist(C,q[0],q[1])<gap*.9?zc:zh(q)},ins=cells(C2,i,gap/2);
    cells(C1,i,0).forEach(function(o){
      var hs=ins.filter(function(q){return polyIn(o,q)});
      caps(M,U,o,hs.map(function(q){return q.slice().reverse()}),zo,function(q){return o.indexOf(q)>=0?1:0});
      /* degrau: a faixa da fenda fica alta, pra brilhar também vista de lado; debaixo da placa desce */
      hs.forEach(function(q){caps(M,U,q,[],function(){return zc},none);q.forEach(function(a,k){var b=q[(k+1)%q.length];wall(M,U,b,a,zc,zc,b,a,zo(b),zo(a));wall(M,U,b,a,-zo(b),-zo(a),b,a,-zc,-zc)})});
      o.forEach(function(q,k){var r=o[(k+1)%o.length];if(edgeDist(C1,(q[0]+r[0])/2,(q[1]+r[1])/2)<1e-5)wall(M,U,q,r,-zo(q),-zo(r),q,r,zo(q),zo(r))});
    });
  });
  return [[V],[M,U]].map(function(a){
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a[0],3));if(a[1])g.setAttribute('uv',new THREE.Float32BufferAttribute(a[1],2));g.computeVertexNormals();return g;
  });
}
function polyIn(o,q){var x=q[0][0],y=q[0][1],r=false;for(var i=0,j=o.length-1;i<o.length;j=i++)if(o[i][1]>y!==o[j][1]>y&&x<(o[j][0]-o[i][0])*(y-o[i][1])/(o[j][1]-o[i][1])+o[i][0])r=!r;return r}
/* Degradê do frio (borda) pro quente (meio da fenda), a partir da cor do material. Vai como textura, que GLB, Blender e Godot entendem. */
function coreMat(k){
  var id=k+'~miolo',m=MATS[id];if(m&&m.userData.de===PAL[k])return m;
  var d=MATDEF[k]||{},hs=new THREE.Color(PAL[k]).getHSL({}),warm=hs.h<.17||hs.h>.95,w=64,px=new Uint8Array(w*4*4),x,y;
  var st=[[0,-.045,hs.s*.95,.12],[.35,-.02,hs.s,.36],[.7,.015,hs.s,.55],[1,.075,hs.s,.78]].map(function(q){return [q[0],new THREE.Color().setHSL((hs.h+(warm?q[1]:0)+1)%1,q[2],q[3])]});
  for(x=0;x<w;x++){
    var t=(x+.5)/w,i=0;while(i<2&&t>st[i+1][0])i++;
    var c=st[i][1].clone().lerp(st[i+1][1],(t-st[i][0])/(st[i+1][0]-st[i][0]));
    for(y=0;y<4;y++){var o=(y*w+x)*4;px[o]=Math.round(c.r*255);px[o+1]=Math.round(c.g*255);px[o+2]=Math.round(c.b*255);px[o+3]=255}
  }
  var tx=new THREE.DataTexture(px,w,4,THREE.RGBAFormat);tx.encoding=THREE.sRGBEncoding;tx.magFilter=tx.minFilter=THREE.LinearFilter;tx.needsUpdate=true;
  m=new THREE.MeshStandardMaterial({color:0x000000,emissive:0xffffff,emissiveMap:tx,roughness:1,metalness:0});m.name=k+'_miolo';
  m.userData={de:PAL[k],brilho:d.brilho||(d.emissiveIntensity>1?d.emissiveIntensity:1)*(d.e||d.emissive?1:2),corFbx:lin(PAL[k])};
  return MATS[id]=m;
}
function makeCracked(p,mk,core,seed){
  var g=crackedGeos(p,seed),r=new THREE.Group(),a=new THREE.Mesh(g[0],getMat(mk)),b=new THREE.Mesh(g[1],coreMat(core));a.name='placas';b.name='miolo';r.add(a);r.add(b);return r;
}
/* ---------- lâmina: contorno com rampa entre a espessura da base e a do fio ---------- */
var LADO={x:[1,0],'-x':[-1,0],y:[0,1],'-y':[0,-1]};
function bladeGeo(p){
  var C=(Array.isArray(p.contorno)?p.contorno:[]).map(function(q){return [Number(q&&q[0]),Number(q&&q[1])]});
  if(C.length<3||C.some(function(q){return !isFinite(q[0])||!isFinite(q[1])}))throw new Error('lamina precisa de "contorno" com pelo menos 3 pontos [x,y]');
  if(polyArea(C)<0)C.reverse();C=cleanPoly(C);if(C.length<3||polyArea(C)<1e-6)throw new Error('contorno da lamina não tem área');
  var base=Math.max(.0005,num(p.espessura_base,.04)/2),fio=Math.max(.00025,num(p.espessura_fio,.002)/2),dir=null,co=p.corte;
  if(co!=null&&co!=='tudo'){dir=Array.isArray(co)?[num(co[0],0),num(co[1],0)]:LADO[co];var dl=dir&&Math.hypot(dir[0],dir[1]);if(!dl)throw new Error('"corte" tem que ser "x", "-x", "y", "-y", "tudo" ou uma direção [dx,dy]');dir=[dir[0]/dl,dir[1]/dl]}
  /* arestas afiadas: as que olham pro lado do corte */
  var E=C.map(function(a,i){var b=C[(i+1)%C.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;return {a:a,b:b,nx:nx,ny:ny,c:nx*a[0]+ny*a[1]}}).filter(function(e){return !dir||-(e.nx*dir[0]+e.ny*dir[1])>.25});
  if(!E.length)throw new Error('nenhuma aresta do contorno olha pro lado do "corte"');
  var ld=function(e,q){return e.nx*q[0]+e.ny*q[1]-e.c},exato=E.every(function(e){return C.every(function(q){return ld(e,q)>-1e-6})}),cells=[],dist;
  if(exato){/* fio reto ou arqueado pra fora: cada aresta vira um bisel plano, e o vinco entre eles sai exato */
    dist=function(q){return E.reduce(function(m,e){return Math.min(m,ld(e,q))},1e9)};
    E.forEach(function(e,i){
      var ps=[C];E.forEach(function(f,j){
        if(i===j)return;var nx=e.nx-f.nx,ny=e.ny-f.ny,c=e.c-f.c;
        if(Math.hypot(nx,ny)<1e-9){if(c<-1e-9||Math.abs(c)<=1e-9&&j<i)ps=[];return}
        ps=ps.reduce(function(r,o){return r.concat(cutPoly(o,nx,ny,c,true))},[]);
      });
      ps.forEach(function(o){cells.push({p:o,e:e})});
    });
  }else{/* fio com reentrância (serrilha): malha fina pela distância até o fio */
    dist=function(q){return E.reduce(function(m,e){var dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((q[0]-e.a[0])*dx+(q[1]-e.a[1])*dy)/(dx*dx+dy*dy)));return Math.min(m,Math.hypot(q[0]-e.a[0]-t*dx,q[1]-e.a[1]-t*dy))},1e9)};
    var lo=[0,1].map(function(k){return Math.min.apply(null,C.map(function(q){return q[k]}))}),hi=[0,1].map(function(k){return Math.max.apply(null,C.map(function(q){return q[k]}))}),st=Math.max(hi[0]-lo[0],hi[1]-lo[1])/22,ps=[C];
    /* linhas levemente irregulares: ponta de serrilha em cima de uma linha deixaria vértice de um lado só */
    [0,1].forEach(function(k){
      var n=Math.max(2,Math.round((hi[k]-lo[k])/st)),r=[],rest=ps;
      for(var i=1;i<=n;i++){var v=lo[k]+(hi[k]-lo[k])*(i+.21*Math.sin(i*12.9898+k*4.1))/n,nx=k?0:1,ny=k?1:0,next=[];rest.forEach(function(o){if(i===n){r.push(o);return}r=r.concat(cutPoly(o,nx,ny,v,true));next=next.concat(cutPoly(o,-nx,-ny,-v,true))});rest=next}
      ps=r;
    });
    ps.forEach(function(o){cells.push({p:o})});
  }
  var dm=cells.reduce(function(m,c){return c.p.reduce(function(m2,q){return Math.max(m2,dist(q))},m)},1e-6),ramp=Math.max(1e-5,Math.min(dm,num(p.rampa,dm)));
  if(exato&&ramp<dm-1e-6)cells=cells.reduce(function(r,c){var e=c.e;return r.concat(cutPoly(c.p,e.nx,e.ny,e.c+ramp,true),cutPoly(c.p,-e.nx,-e.ny,-e.c-ramp,true))},[]).map(function(o){return {p:o}});
  var z=function(q){return fio+(base-fio)*Math.max(0,Math.min(1,dist(q)/ramp))},V=[],put=function(a,za,b,zb,c,zc){V.push(a[0],a[1],za,b[0],b[1],zb,c[0],c[1],zc)};
  cells.forEach(function(c){
    var o=c.p,h=o.map(z);
    THREE.ShapeUtils.triangulateShape(o.map(function(q){return new THREE.Vector2(q[0],q[1])}),[]).forEach(function(t){
      var i=t[0],j=t[1],k=t[2];if(polyArea([o[i],o[j],o[k]])<0){var s=j;j=k;k=s}
      put(o[i],h[i],o[j],h[j],o[k],h[k]);put(o[i],-h[i],o[k],-h[k],o[j],-h[j]);
    });
    o.forEach(function(q,i){var j=(i+1)%o.length,r=o[j];if(edgeDist(C,(q[0]+r[0])/2,(q[1]+r[1])/2)>1e-6)return;put(q,-h[i],r,-h[j],r,h[j]);put(q,-h[i],r,h[j],q,h[i])});
  });
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));
  return crease(g,exato?8:35);/* suaviza só a curva do fio; o vinco da lâmina continua vivo */
}
/* ---------- formas livres: anéis empilhados e malha ponto a ponto ---------- */
/* Triângulos soltos, já com a frente pra fora: acerta o sentido de cada pedaço ligado pelo volume dele */
function flatGeo(P,T){
  var E={},viz=T.map(function(){return []}),ok=T.map(function(){return false}),V=[];
  T.forEach(function(t,i){for(var k=0;k<3;k++){var a=t[k],b=t[(k+1)%3],q=Math.min(a,b)+'|'+Math.max(a,b);(E[q]=E[q]||[]).push([i,a<b])}});
  var aberta=Object.keys(E).some(function(q){return E[q].length===1});
  Object.keys(E).forEach(function(q){var l=E[q];if(l.length===2){var m=l[0][1]===l[1][1];viz[l[0][0]].push([l[1][0],m]);viz[l[1][0]].push([l[0][0],m])}});
  T.forEach(function(_,i){
    if(ok[i])return;ok[i]=true;var grupo=[i],vol=0;
    for(var h=0;h<grupo.length;h++)viz[grupo[h]].forEach(function(v){if(ok[v[0]])return;ok[v[0]]=true;var t=T[v[0]],vira=v[1]!==!!T[grupo[h]].vira;if(vira){t.reverse();t.vira=true}grupo.push(v[0])});
    grupo.forEach(function(j){var a=P[T[j][0]],b=P[T[j][1]],c=P[T[j][2]];vol+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0])});
    grupo.forEach(function(j){var t=vol<0?T[j].slice().reverse():T[j];t.forEach(function(v){V.push(P[v][0],P[v][1],P[v][2])})});
  });
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.computeVertexNormals();g.userData.aberta=aberta;return g;
}
/* Anéis de baixo pra cima. "raio" e "y" podem ser lista: os valores se repetem em volta, e é isso que faz pontas e dobras. */
function ringsGeo(p){
  var A=Array.isArray(p.aneis)?p.aneis:[],n=Math.max(3,Math.min(96,Math.round(num(p.lados,8)))),P=[],T=[];
  if(A.length<2)throw new Error('aneis precisa de pelo menos 2 anéis {"y","raio"}');if(A.length>40)throw new Error('aneis aceita até 40 anéis');
  var val=function(v,i,d){return Array.isArray(v)?num(v[i%v.length],d):num(v,d)};
  var R=A.map(function(a,k){
    if(!a||typeof a!=='object')throw new Error('anel '+(k+1)+' inválido');
    var c=Array.isArray(a.centro)?a.centro:[0,0],g=rad(num(a.giro,0)),l=[],ponta=[].concat(a.raio==null?0:a.raio).every(function(v){return !(Math.abs(Number(v))>1e-6)});
    if(ponta){P.push([num(c[0],0),val(a.y,0,0),num(c[1],0)]);for(var q=0;q<n;q++)l.push(P.length-1);return l}
    for(var i=0;i<n;i++){var t=i/n*Math.PI*2+g,r=Math.max(1e-4,val(a.raio,i,.1));P.push([num(c[0],0)+Math.sin(t)*r,val(a.y,i,0),num(c[1],0)+Math.cos(t)*r]);l.push(P.length-1)}
    return l;
  });
  var tri=function(a,b,c){if(a!==b&&b!==c&&a!==c)T.push([a,b,c])},d2=function(a,b){return Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1],P[a][2]-P[b][2])};
  for(var k=0;k+1<R.length;k++)for(var i=0;i<n;i++){
    var a=R[k][i],b=R[k][(i+1)%n],c=R[k+1][(i+1)%n],d=R[k+1][i];
    if(d2(a,c)<=d2(b,d)){tri(a,b,c);tri(a,c,d)}else{tri(a,b,d);tri(b,c,d)}/* diagonal mais curta: a dobra cai onde a forma pede */
  }
  [R[0],R[R.length-1]].forEach(function(l,e){
    if(l[0]===l[1])return;var m=[0,0,0];l.forEach(function(v){for(var q=0;q<3;q++)m[q]+=P[v][q]/n});P.push(m);var c=P.length-1;
    for(var i=0;i<n;i++)if(e)tri(c,l[i],l[(i+1)%n]);else tri(c,l[(i+1)%n],l[i]);
  });
  return flatGeo(P,T);
}
/* Menor casca convexa em volta dos pontos */
function hullTris(P){
  var sub=function(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]},cr=function(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]},dt=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]};
  var far=function(f){var b=-1,m=1e-7;P.forEach(function(q,i){var v=f(q);if(v>m){m=v;b=i}});if(b<0)throw new Error('os pontos da malha estão todos na mesma linha ou no mesmo plano');return b};
  var i0=0,i1=far(function(q){var v=sub(q,P[0]);return dt(v,v)}),u=sub(P[i1],P[0]),i2=far(function(q){var v=cr(u,sub(q,P[0]));return dt(v,v)}),n0=cr(u,sub(P[i2],P[0])),l0=Math.sqrt(dt(n0,n0)),i3=far(function(q){return Math.abs(dt(n0,sub(q,P[0])))/l0});
  var mid=[0,1,2].map(function(k){return (P[i0][k]+P[i1][k]+P[i2][k]+P[i3][k])/4}),F=[];
  function face(a,b,c){var n=cr(sub(P[b],P[a]),sub(P[c],P[a])),l=Math.sqrt(dt(n,n))||1;n=[n[0]/l,n[1]/l,n[2]/l];if(dt(n,sub(mid,P[a]))>0){var t=b;b=c;c=t;n=[-n[0],-n[1],-n[2]]}return {v:[a,b,c],n:n,d:dt(n,P[a])}}
  F=[face(i0,i1,i2),face(i0,i1,i3),face(i0,i2,i3),face(i1,i2,i3)];
  P.forEach(function(q,i){
    if(i===i0||i===i1||i===i2||i===i3)return;var ve=F.filter(function(f){return dt(f.n,q)-f.d>1e-7});if(!ve.length)return;
    var E={};ve.forEach(function(f){for(var k=0;k<3;k++)E[f.v[k]+'|'+f.v[(k+1)%3]]=1});F=F.filter(function(f){return ve.indexOf(f)<0});
    Object.keys(E).forEach(function(e){var s=e.split('|').map(Number);if(!E[s[1]+'|'+s[0]])F.push(face(s[0],s[1],i))});
  });
  return F.map(function(f){return f.v});
}
function meshGeo(p){
  var P=(Array.isArray(p.pontos)?p.pontos:[]).map(function(q){return [0,1,2].map(function(k){return Number(q&&q[k])})});
  if(P.length<4||P.some(function(q){return !q.every(isFinite)}))throw new Error('malha precisa de "pontos" com pelo menos 4 [x,y,z]');if(P.length>600)throw new Error('malha aceita até 600 pontos');
  if(!Array.isArray(p.faces)||!p.faces.length)return flatGeo(P,hullTris(P));
  var T=[];p.faces.forEach(function(f,i){
    if(!Array.isArray(f)||f.length<3||f.some(function(v){return !(v>=0&&v<P.length&&v%1===0)}))throw new Error('face '+(i+1)+' da malha tem que listar 3 ou mais índices de pontos, de 0 a '+(P.length-1));
    for(var k=1;k+1<f.length;k++)if(f[0]!==f[k]&&f[k]!==f[k+1]&&f[0]!==f[k+1])T.push([f[0],f[k],f[k+1]]);
  });
  if(!T.length)throw new Error('a malha não tem nenhuma face válida');return flatGeo(P,T);
}
/* ---------- variar_cor: cada triângulo num tom, e mais escuro virado pra baixo ---------- */
/* Os tons vão numa textura pequena (x = claro/escuro, y = mais quente/mais frio) e cada triângulo aponta pra um ponto dela.
   Cor de vértice seria mais direto, mas o Godot importa com ela desligada. */
var TOM=null;
function toneMap(){
  if(TOM)return TOM;var w=64,h=8,px=new Uint8Array(w*h*4),s8=function(v){v=clamp01(v);return Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055))};
  for(var y=0;y<h;y++)for(var x=0;x<w;x++){var t=x/(w-1),q=(y/(h-1)-.5)*.16,o=(y*w+x)*4;px[o]=s8(t*(1+q));px[o+1]=s8(t);px[o+2]=s8(t*(1-q));px[o+3]=255}
  TOM=new THREE.DataTexture(px,w,h,THREE.RGBAFormat);TOM.encoding=THREE.sRGBEncoding;TOM.magFilter=TOM.minFilter=THREE.LinearFilter;TOM.needsUpdate=true;return TOM;
}
function tintMesh(m,amt,seed){
  m.userData.veste=['cor',amt,seed];
  var k=m.material.name,id=k+'~cor',g=m.geometry.index?m.geometry.toNonIndexed():m.geometry,n=g.attributes.position.count,U=new Float32Array(n*2),N=g.attributes.normal,R=rng(seed+3);
  for(var i=0;i<n;i+=3){
    var y=(N.getY(i)+N.getY(i+1)+N.getY(i+2))/3,t=clamp01(1-amt*(.62*R()+.5*Math.max(0,-y))),q=.5+amt*(R()-.5);
    for(var v=0;v<3;v++){U[(i+v)*2]=(t*63+.5)/64;U[(i+v)*2+1]=(q*7+.5)/8}
  }
  g.setAttribute('uv',new THREE.BufferAttribute(U,2));if(g!==m.geometry)m.geometry.dispose();m.geometry=g;
  if(!MATS[id]){MATS[id]=m.material.clone();MATS[id].name=k;MATS[id].map=toneMap()}
  m.material=MATS[id];
}
/* ---------- textura no material: padrão que veste a peça inteira (veio, tijolo...) ou um PNG, projetado pelos 3 planos ---------- */
/* Ruído de valor que emenda nas bordas: c células por volta */
function perNoise(c,R,cy){cy=cy||c;var g=[];for(var i=0;i<c*cy;i++)g.push(R());var sm=function(t){return t*t*(3-2*t)};
  return function(u,v){var x=u*c,y=v*cy,X=Math.floor(x),Y=Math.floor(y),fx=sm(x-X),fy=sm(y-Y),at=function(a,b){return g[((b%cy+cy)%cy)*c+((a%c+c)%c)]},a=at(X,Y)+(at(X+1,Y)-at(X,Y))*fx,b=at(X,Y+1)+(at(X+1,Y+1)-at(X,Y+1))*fx;return a+(b-a)*fy}}
var hash2=function(a,b){var n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n)};
/* cada padrão: escala padrão (m por volta) e f(u,v) -> escurecimento 0..1 (0 = a cor do material) */
var TEXTURAS={
  veio:{escala:.4,fundo:.016,rel:.5,br:function(d){return .22*d-.08},f:function(R){var a=perNoise(4,R),b=perNoise(8,R),fib=perNoise(6,R,48);return function(u,v){var n=a(u,v)*.65+b(u,v)*.35,t=v*10+n*2.4,anel=Math.pow(.5+.5*Math.sin(t*Math.PI*2),3);return .5*anel+.28*fib(u,v)+.18*n}}},
  tijolo:{escala:.5,fundo:.05,rel:.5,br:function(d){return d>.7?.2:.1*d-.05},h:function(R){var n=perNoise(32,R),n2=perNoise(12,R);return function(u,v){
    var rv=v*4,row=Math.floor(rv),fv=rv-row,uu=u*2+(row%2)*.5,col=Math.floor(uu),fu=uu-col,e=Math.min(Math.min(fv-.09,1-fv)/4,Math.min(fu-.045,1-fu)/2),g=.12*n(u,v)+.1*n2(u,v);
    return e<=0?g*.6:.3+.7*Math.min(1,Math.pow(e/.022,.6))*(.86+.14*hash2(row,((col%2)+2)%2+7))-g}},f:function(R){var n=perNoise(32,R);return function(u,v){var rv=v*4,row=Math.floor(rv),fv=rv-row,uu=u*2+(row%2)*.5,col=Math.floor(uu),fu=uu-col;if(fv<.09||fu<.045)return .75+.1*n(u,v);return .3*hash2(row,((col%2)+2)%2)+.2*n(u,v)}}},
  ladrilho:{escala:.6,fundo:.016,rel:.5,br:function(d){return d>.7?.35:-.22+.3*d},h:function(R){var n=perNoise(4,R);return function(u,v){var x=u*2,y=v*2,fx=x-Math.floor(x),fy=y-Math.floor(y),d=Math.min(fx,fy,1-fx,1-fy);return d<.02?0:Math.min(1,.45+(d-.02)/.03*.5)+.05*n(u,v)}},f:function(R){var n=perNoise(16,R);return function(u,v){var x=u*2,y=v*2,fx=x-Math.floor(x),fy=y-Math.floor(y),d=Math.min(fx,fy,1-fx,1-fy);if(d<.02)return .8;return .12*hash2(Math.floor(x),Math.floor(y))+(d<.06?.25*(1-(d-.02)/.04):0)+.08*n(u,v)}}},
  tecido:{escala:.12,fundo:.06,rel:.5,br:function(d){return .1},f:function(R){var n=perNoise(8,R);return function(u,v){var x=u*16,y=v*16,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,emu=(i+j)%2===0,perfil=emu?Math.sin(Math.PI*fy):Math.sin(Math.PI*fx);return .55*(1-perfil)+.15*n(u,v)}}},
  escovado:{escala:.3,fundo:.004,rel:.5,br:function(d){return .6*(d-.42)},f:function(R){var r=perNoise(2,R,128),r2=perNoise(3,R,32),n=perNoise(4,R);return function(u,v){return .45*r(u,v)+.25*r2(u,v)+.15*n(u,v)}}},
  ruido:{escala:.35,fundo:.08,rel:.5,br:function(d){return .4*(d-.5)},f:function(R){var a=perNoise(3,R),b=perNoise(6,R),c=perNoise(12,R),d=perNoise(24,R);return function(u,v){return .15+.75*(a(u,v)*.42+b(u,v)*.3+c(u,v)*.19+d(u,v)*.09)}}},
  pixel:{escala:.02,cel:16,fundo:.02,rel:0,f:function(R){var g=[];for(var i=0;i<256;i++)g.push(.18+.72*R());return function(u,v){return g[Math.floor(v*16)%16*16+Math.floor(u*16)%16]}}},/* aqui a escala é a de UM pixel; o desenho tem 16x16 */
  desgaste:{escala:.4,fundo:.012,rel:.5,br:function(d){return d>.25?.15+.3*d:-.06},me:function(d){return d>.25?1-.35*Math.min(1,d*1.2):1},f:function(R){var a=perNoise(4,R),b=perNoise(16,R),c=perNoise(48,R);return function(u,v){var n=a(u,v)*.55+b(u,v)*.3+c(u,v)*.15;return n>.62?.25+.75*Math.min(1,(n-.62)*3.2):.18*n}}},
  pelo:{escala:.12,fundo:.004,rel:.5,px:512,br:function(d){return .12-.2*d},f:function(R){var q=peloLiso(R),W=q.W,f=function(u,v){return 1-q.T[Math.floor(v*W)%W*W+Math.floor(u*W)%W]};f.h=function(u,v){return q.A[Math.floor(v*W)%W*W+Math.floor(u*W)%W]};return f}}/* corre no sentido do "pelo" da peça */
};
/* base lisa pra material que só tem arranhão */
var LISO={escala:.5,fundo:0,f:function(){return function(){return 0}},br:function(){return 0}};
/* Arranhões: riscos finos e curtos, com alguns fundos e compridos, em bandos que correm mais ou menos juntos. 0..1 por pixel, emenda nas bordas. */
function riscos(W,H,q,seed){
  var S=new Float32Array(W*H),R=rng(seed+17),n=Math.round(6+q*q*170+q*70),dir=0,bx=0,by=0,e=W/512;
  for(var i=0;i<n;i++){
    if(i%5===0){dir=R()*Math.PI;bx=R()*W;by=R()*H}/* cada bando de 5 tem seu lugar e sua direção */
    var fundo=i%11===3,solto=R()<.3,a=solto?R()*Math.PI:dir+(R()-.5)*.35,c=(fundo?.18+.3*R():.05+.25*R()*R()+.05*R())*W,x=solto?R()*W:bx+(R()-.5)*W*.22,y=solto?R()*H:by+(R()-.5)*H*.22,
      larg=(fundo?.9+.9*R():.5+.35*R())*Math.max(.6,e),alt=fundo?.75+.25*R():.15+.45*R(),curva=(R()-.5)*(fundo?.25:.6)/c,passos=Math.ceil(c*2);
    for(var k=0;k<=passos;k++){
      var t=k/passos,l=larg*Math.min(1,.25+4*Math.min(t,1-t)),v=alt*Math.min(1,6*Math.min(t,1-t)+.1),r=Math.ceil(l+1),X=Math.floor(x),Y=Math.floor(y);/* afina nas pontas */
      for(var dy=-r;dy<=r;dy++)for(var dx=-r;dx<=r;dx++){
        var d=Math.hypot(X+dx+.5-x,Y+dy+.5-y),z=v*clamp01(l+.5-d);if(z<=0)continue;
        var o=((Y+dy)%H+H)%H*W+((X+dx)%W+W)%W;if(z>S[o])S[o]=z;
      }
      x+=Math.cos(a)*.5;y+=Math.sin(a)*.5;a+=curva*.5;
    }
  }
  return S;
}
/* Cor automática do risco: mais clara que o material, ou mais escura se ele já é quase branco */
function corRisco(hex){var c=new THREE.Color(hex),l=.3*c.r+.59*c.g+.11*c.b;if(l>.72)c.multiplyScalar(.6);else c.lerp(new THREE.Color(1,1,1),.38);return c.convertSRGBToLinear()}
var TXC={};
function texDados(px,W,H,srgb){
  var t=new THREE.DataTexture(px,W,H,THREE.RGBAFormat);if(srgb)t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;
  var pot=!(W&W-1)&&!(H&H-1);t.generateMipmaps=pot;t.minFilter=pot?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
}
/* Três mapas da mesma receita: cor, relevo (normal) e brilho (G = áspero, B = metal). O fundo do rejunte cai no mesmo lugar nos três. */
function textureTex(tx,stain,cells,asp,cor,met){
  var ar=tx.arr,teto=Math.min(1,asp+.35);/* o material fica com o áspero máximo, e o mapa só abaixa */
  var key=JSON.stringify([tx.img?tx.tipo.length+':'+tx.tipo.slice(-64)+tx.tipo.slice(64,128):tx.tipo,tx.forca,tx.giro,tx.semente,tx.relevo,Math.round((stain||0)*20),cells||0,asp].concat(ar?[ar,cor.getHexString(),met]:[]));if(TXC[key])return TXC[key];
  var W=256,H=256,px,im=null,T=tx.img?null:TEXTURAS[tx.tipo]||LISO;
  if(T&&T.px)W=H=T.px;if(ar&&!tx.img)W=H=512;/* risco é fino: em 256 vira borrão */
  if(tx.img){im=readPng(fromB64(tx.tipo),512);W=im.w;H=im.h}
  px=new Uint8Array(W*H*4);
  var f=T&&T.f(rng(tx.semente)),fh=T&&(T.h?T.h(rng(tx.semente)):f.h),R=rng(41),sn=stain?[perNoise(cells,R),perNoise(cells*2,R),perNoise(cells*4,R)]:null,s8=function(v){v=clamp01(v);return Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055))},l8=function(b){return Math.pow(b/255,2.2)},
    A=new Float32Array(W*H),B=T&&T.br||ar?new Uint8Array(W*H*4):null;
  /* O mapa só escurece a cor do material. Pra caber risco mais claro que a tinta (ou metal embaixo dela), o material fica com o maior dos dois e o mapa desce até cada um. */
  var S=ar&&riscos(W,H,ar.q,ar.semente),cr=ar&&(ar.cor?lin(ar.cor):corRisco('#'+cor.clone().convertLinearToSRGB().getHexString())),mr=ar&&(ar.m==null?met:ar.m),mt=ar&&Math.max(met,mr),ct=ar&&{r:Math.max(cor.r,cr.r,1e-4),g:Math.max(cor.g,cr.g,1e-4),b:Math.max(cor.b,cr.b,1e-4)},
    ra=ar&&(ar.m>=.5?.35:asp<.45?asp+.25:asp-.2);/* polido fica fosco no risco, fosco fica liso */
  for(var y=0;y<H;y++)for(var x=0;x<W;x++){
    var u=(x+.5)/W,v=(y+.5)/H,o=(y*W+x)*4,r,g,b,k=1;
    if(sn){var nn=sn[0](u,v)*.55+sn[1](u,v)*.3+sn[2](u,v)*.15,d=clamp01((nn-.38)*1.9);k=1-stain*(.25+.9*d*d)}
    if(im){var q=((H-1-y)*W+x)*4;r=l8(im.rgba[q])*k;g=l8(im.rgba[q+1])*k;b=l8(im.rgba[q+2])*k;A[y*W+x]=.3*r+.6*g+.1*b}
    else{var p=tx.giro?[v,u]:[u,v],e=clamp01(f(p[0],p[1])),L=(1-tx.forca*e)*k;r=g=b=L;A[y*W+x]=fh?fh(p[0],p[1]):1-e;
      if(B){B[o]=255;B[o+1]=Math.round(255*Math.max(.05,Math.min(1,(asp+(T.br?T.br(e):0)+.25*(1-k))/teto)));B[o+2]=Math.round(255*(T.me?T.me(e):1)*(.4+.6*k));B[o+3]=255}}
    if(ar){
      var w=Math.min(1,S[y*W+x]*1.15),ba=T?B[o+1]/255*teto:asp,bm=T?B[o+2]/255*met:met,mi=function(p,q){return p+(q-p)*w};
      r=mi(r*cor.r,cr.r*k)/ct.r;g=mi(g*cor.g,cr.g*k)/ct.g;b=mi(b*cor.b,cr.b*k)/ct.b;
      B[o]=255;B[o+1]=Math.round(255*Math.max(.05,Math.min(1,mi(ba,ra)/teto)));B[o+2]=Math.round(255*(mt?mi(bm,mr)/mt:1));B[o+3]=255;
    }
    px[o]=s8(r);px[o+1]=s8(g);px[o+2]=s8(b);px[o+3]=255;
  }
  var N=null,fu=tx.relevo*2*(T?T.fundo:.03);
  /* junta o relevo da receita com o fundo do risco, já na medida final */
  if(ar&&ar.fundo){for(y=0;y<W*H;y++)A[y]=A[y]*fu-S[y]*ar.fundo;fu=1}
  if(fu>0){N=new Uint8Array(W*H*4);
    for(y=0;y<H;y++)for(x=0;x<W;x++){
      var at=function(a,b){return A[((b+H)%H)*W+(a+W)%W]},nx=-(at(x+1,y)-at(x-1,y))*W/2*fu,ny=-(at(x,y+1)-at(x,y-1))*H/2*fu,l=1/Math.sqrt(nx*nx+ny*ny+1),z=(y*W+x)*4;
      N[z]=Math.round((nx*l*.5+.5)*255);N[z+1]=Math.round((ny*l*.5+.5)*255);N[z+2]=Math.round((l*.5+.5)*255);N[z+3]=255;
    }}
  return TXC[key]={cor:texDados(px,W,H,true),relevo:N&&texDados(N,W,H),brilho:B&&texDados(B,W,H),teto:teto,cor0:ct,metal:mt};
}
/* Encaixa a textura na forma. 1 volta = "esc" metros. Devolve a geometria com uv.
   - quem segue um caminho (varredura, tubo, tronco, toro, fita) traz "uvm" = [ao longo, volta total se fecha, em torno 0..1, perímetro]; perímetro 0 = em torno já em metros; -1 = tampa
   - "cil": enrola em volta do eixo Y e fecha a emenda com um número inteiro de voltas; tampa e parede de corte são planas
   - o resto: cada triângulo inteiro usa um plano só, escolhido pela normal suave (em pedra e bicho a divisa sai limpa)
   auto = o desenho (veio da madeira) corre no comprimento da peça */
function mapear(g,esc,seed,modo,auto){
  var pent=modo&&modo.pelo&&pentear(g,esc,seed,modo.pelo);
  var ix=g.index,P=g.attributes.position,N=g.attributes.normal,Q=g.attributes.uvm,n=ix?ix.count:P.count,U=new Float32Array(n*2),R=rng(seed),ou=R(),ov=R(),i,j;
  var b=new THREE.Box3().setFromBufferAttribute(P),S=b.getSize(new THREE.Vector3()),L=S.y>=S.x&&S.y>=S.z?'y':S.x>=S.z?'x':'z',rm=1e-6,v=[0,1,2].map(function(){return new THREE.Vector3()}),e=new THREE.Vector3(),f=new THREE.Vector3(),c=new THREE.Vector3();
  if(modo==='cil')for(i=0;i<P.count;i++)rm=Math.max(rm,Math.hypot(P.getX(i),P.getZ(i)));
  var voltas=function(m){return Math.max(1,Math.round(m/esc))},giros=voltas(2*Math.PI*rm);
  function plano(ax,q){var h=ax==='x'?'z':'x',w=ax==='y'?'z':'y',o=ax==='x'?[0,0]:ax==='y'?[.31,0]:[.57,.19],r=[q[h]/esc+o[0],q[w]/esc+o[1]];return auto&&w===L?[r[1],r[0]]:r}
  function maior(x,y,z){x=Math.abs(x);y=Math.abs(y);z=Math.abs(z);return x>=y&&x>=z?'x':y>=z?'y':'z'}
  if(pent)U=pent;else for(i=0;i<n;i+=3){
    var d=[0,1,2].map(function(k){return ix?ix.getX(i+k):i+k}),uv;
    d.forEach(function(q,k){v[k].fromBufferAttribute(P,q)});
    if(Q&&d.every(function(q){return Q.getW(q)>=0}))uv=d.map(function(q){var lu=Q.getY(q),pe=Q.getW(q);return [lu>0?Q.getX(q)/lu*voltas(lu):Q.getX(q)/esc,pe>0?Q.getZ(q)*voltas(pe):Q.getZ(q)/esc]});
    else{
      f.subVectors(v[1],v[0]).cross(e.subVectors(v[2],v[0]));if(f.length()<1e-16)f.fromBufferAttribute(N,d[0]);f.normalize();
      c.copy(v[0]).add(v[1]).add(v[2]).multiplyScalar(1/3);var ra=Math.hypot(c.x,c.z),frente=ra>1e-7?Math.abs(f.x*c.x+f.z*c.z)/ra:0;
      if(modo==='cil'&&Math.abs(f.y)<.75){
        var a0=Math.atan2(c.x,c.z);
        uv=v.map(function(q){
          var r=Math.hypot(q.x,q.z),t;if(frente<.45)t=[r/esc,q.y/esc];
          else{var a=r<rm*1e-4?a0:Math.atan2(q.x,q.z);while(a-a0>Math.PI)a-=2*Math.PI;while(a-a0<-Math.PI)a+=2*Math.PI;t=[a/(2*Math.PI)*giros,q.y/esc]}
          return auto&&S.y>.3*Math.max(S.x,S.z)?[t[1],t[0]]:t;/* tora baixa também tem o veio em pé; só disco fino não */
        });
      }else{var ax=maior(N.getX(d[0])+N.getX(d[1])+N.getX(d[2]),N.getY(d[0])+N.getY(d[1])+N.getY(d[2]),N.getZ(d[0])+N.getZ(d[1])+N.getZ(d[2]));uv=v.map(function(q){return plano(ax,q)})}
    }
    for(j=0;j<3;j++){U[(i+j)*2]=uv[j][0]+ou;U[(i+j)*2+1]=uv[j][1]+ov}
  }
  /* malha indexada segue indexada: só repete o vértice que precisa de duas posições na textura */
  var r=new THREE.BufferGeometry(),ks=Object.keys(g.attributes).filter(function(k){return k!=='uv'&&k!=='uvm'});r.userData=Object.assign({},g.userData);
  if(!ix){ks.forEach(function(k){r.setAttribute(k,g.attributes[k])});r.setAttribute('uv',new THREE.BufferAttribute(U,2));return r}
  var ja={},ord=[],I=[],uvs=[];
  for(i=0;i<n;i++){var o=ix.getX(i),key=o+','+Math.round(U[i*2]*2e3)+','+Math.round(U[i*2+1]*2e3),w=ja[key];if(w==null){w=ja[key]=ord.length;ord.push(o);uvs.push(U[i*2],U[i*2+1])}I.push(w)}
  ks.forEach(function(k){var a=g.attributes[k],z=a.itemSize,x=new Float32Array(ord.length*z);ord.forEach(function(o,q){for(var c=0;c<z;c++)x[q*z+c]=a.array[o*z+c]});r.setAttribute(k,new THREE.BufferAttribute(x,z))});
  r.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));r.setIndex(I);return r;
}
/* Quem enrola a textura em volta do eixo Y */
var ENROLA={cilindro:'cil',cone:'cil',aneis:'cil',esfera:'cil'};
function encaixar(m,esc,seed,modo,auto){var g=m.geometry;if(m.userData.pano){if(!m.userData.veste){var uv=g.attributes.uv;for(var i=0;i<uv.array.length;i++)uv.array[i]/=esc;uv.needsUpdate=true}m.userData.veste=['pano'];return}m.geometry=mapear(g,esc,seed,modo,auto);if(g.index)g.dispose();m.userData.veste=['uv',esc,seed,modo||'plano',!!auto]}
/* veste a malha com a textura do material; manchas da peça entram na mesma textura (o GLB só leva uma textura de cor) */
function textureMesh(m,tx,stain,stainSize,seed,modo){
  var k=m.material.name,cells=stain?Math.max(1,Math.min(16,Math.round(tx.escala/Math.max(.002,stainSize)))):0,t=tx.foto?fotoTex(tx):textureTex(tx,stain,cells,m.material.roughness,m.material.color,m.material.metalness),id=k+'~tx'+t.cor.uuid;
  if(!m.userData.veste||!m.geometry.attributes.uv)encaixar(m,tx.escala,seed,modo,tx.auto);
  if(!MATS[id]){
    var n=MATS[id]=m.material.clone();n.name=k;n.map=t.cor;if(t.relevo)n.normalMap=t.relevo;
    if(t.foto){if(t.brilho){n.roughnessMap=t.brilho;if((MATDEF[k]||{}).r==null)n.roughness=1}if(t.relevo)n.normalScale.set(t.forca,t.forca)}
    else if(t.brilho){n.roughnessMap=n.metalnessMap=t.brilho;n.roughness=t.teto}
    if(t.cor0){n.userData.corLisa={r:n.color.r,g:n.color.g,b:n.color.b};n.color.setRGB(t.cor0.r,t.cor0.g,t.cor0.b);n.metalness=t.metal}/* o FBX vai sem textura: leva a cor da tinta */
  }
  m.material=MATS[id];
}
/* ---------- pelo: a pele leva textura de fios penteada e, por cima, mechas recortadas numa malha só ---------- */
/* O sentido é um campo: "de" = o ponto de onde o pelo nasce (focinho, redemoinho) e corre pra longe; sem ele, "sentido". Sempre deitado na superfície. */
function lerPelo(p){
  var d=p.pelo===true?{}:p.pelo;if(!d||typeof d!=='object')return null;
  var c=(Array.isArray(d.comprimento)?d.comprimento:[d.comprimento,d.comprimento]).map(function(v){return Math.max(.002,Math.min(.5,num(v,.02)))}),ev=(Array.isArray(d.evitar)?d.evitar:[]).filter(function(q){return Array.isArray(q)&&q.length>3}).map(function(q){return q.map(Number)}),k='xyz'.indexOf(p.simetria===true?'x':p.simetria||'?');
  if(k>=0)ev=ev.concat(ev.map(function(q){q=q.slice();q[k]*=-1;return q}));
  return {c:c.length>1?c:[c[0],c[0]],de:Array.isArray(d.de)?arr3(d.de,0):null,sentido:Array.isArray(d.sentido)?arr3(d.sentido,0):[0,-.6,-1],dens:Math.max(0,Math.min(3,num(d.densidade,1))),lev:clamp01(num(d.arrepio,.3)),evitar:ev,semente:num(d.semente,5)};
}
function fluxo(fl,x,y,z,nx,ny,nz){
  for(var v=fl.de?0:1;v<3;v++){
    var a=v===0?[x-fl.de[0],y-fl.de[1],z-fl.de[2]]:v===1?fl.sentido:[.3,-1,.2],l=Math.hypot(a[0],a[1],a[2])||1,k=(a[0]*nx+a[1]*ny+a[2]*nz)/l,X=a[0]/l-nx*k,Y=a[1]/l-ny*k,Z=a[2]/l-nz*k,m=Math.hypot(X,Y,Z);
    if(m>.08)return [X/m,Y/m,Z/m];
  }
  return [1,0,0];
}
/* Um fio na imagem, da raiz à ponta: afina, clareia e fica por cima de quem veio antes. poe(x,y,cobre,alto,tom) */
function fio(R,x,y,comp,larg,poe){
  var a=(R()-.5)*.3,cv=(R()-.5)*.5,tom=.55+.45*R(),n=Math.ceil(comp*1.3);
  for(var i=0;i<=n;i++){
    var t=i/n,l=larg*(1-.85*t*t),X=Math.floor(x),Y=Math.floor(y),r=Math.ceil(l+1);
    for(var dx=-r;dx<=r;dx++){var d=Math.abs(X+dx+.5-x),c=clamp01(l+.5-d);if(c>0)poe(X+dx,Y,c,(.35+.65*Math.sqrt(t))*(1-.6*Math.pow(d/(l+.5),2)),tom*(.72+.28*Math.pow(t,.7)))}
    x+=Math.sin(a+cv*t)/1.3;y+=1/1.3;
  }
}
/* Textura da pele: fios densos subindo no v, emenda nas bordas */
function peloLiso(R){
  var W=512,T=new Float32Array(W*W).fill(.35),A=new Float32Array(W*W).fill(.1),on=perNoise(5,R);
  for(var i=0;i<5200;i++){var x0=R()*W,y0=R()*W,m=.75+.5*on(x0/W,y0/W);fio(R,x0,y0,W*(.07+.12*R()),.55+.7*R(),function(x,y,c,h,t){var o=((y%W+W)%W)*W+((x%W+W)%W);T[o]+=(Math.min(1,t*m)-T[o])*c;A[o]+=(h-A[o])*c})}
  return {W:W,T:T,A:A};
}
/* Mechas: 4 desenhos lado a lado, com recorte. O vazio leva a cor do fio, senão a borda sai com contorno */
var MECHA=null;
function mechaTex(){
  if(MECHA)return MECHA;
  var C=128,W=C*4,H=256,px=new Uint8Array(W*H*4),R=rng(77),s8=function(v){v=clamp01(v);return Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055))},T=new Float32Array(W*H).fill(.7),A=new Float32Array(W*H);
  for(var c=0;c<4;c++)for(var i=0;i<17;i++){
    var u=clamp01(.5+(R()+R()-1)*.55),alt=H*(.3+.68*Math.pow(R(),.7))*(1-.35*Math.abs(u-.5)*2);/* comprimentos bem soltos: ponta alinhada vira escama */
    fio(R,c*C+C*(.09+.82*u),0,Math.max(H*.25,alt),1.7+1.3*R(),function(x,y,k,h,t){if(x<c*C+1||x>=c*C+C-1||y<0||y>=H-1)return;var o=y*W+x;T[o]+=(t-T[o])*k;A[o]=Math.max(A[o],k)});
  }
  for(i=0;i<W*H;i++){px[i*4]=px[i*4+1]=px[i*4+2]=s8(T[i]);px[i*4+3]=Math.round(255*A[i])}
  MECHA=texDados(px,W,H,true);MECHA.wrapS=MECHA.wrapT=THREE.ClampToEdgeWrapping;MECHA.anisotropy=8;return MECHA;
}
/* Penteia a textura na malha: retalhos pequenos, cada um com o v no sentido do pelo. A divisa parece mecha, e as de verdade tampam o resto. */
function pentear(g,esc,seed,fl){
  var ix=g.index,P=g.attributes.position,N=g.attributes.normal,n=ix?ix.count:P.count,U=new Float32Array(n*2),R=rng(seed+9),r=esc*.28,H={},S=[],i,j,k;
  var cel=function(v){return Math.floor(v/r)},ch=function(a,b,c){return a+','+b+','+c};
  var perto=function(x,y,z,nx,ny,nz){var m=1e9,q=null,a=cel(x),b=cel(y),c=cel(z);
    for(var u=-2;u<3;u++)for(var v=-2;v<3;v++)for(var w=-2;w<3;w++){var l=H[ch(a+u,b+v,c+w)];if(l)for(var h=0;h<l.length;h++){var s=l[h],d=Math.pow(s.p[0]-x,2)+Math.pow(s.p[1]-y,2)+Math.pow(s.p[2]-z,2)+r*r*1.5*(1-s.n[0]*nx-s.n[1]*ny-s.n[2]*nz);if(d<m){m=d;q=s}}}
    return {s:q,d:m}};
  for(i=0;i<P.count;i++){
    var p=[P.getX(i),P.getY(i),P.getZ(i)],m=[N.getX(i),N.getY(i),N.getZ(i)];if(perto(p[0],p[1],p[2],m[0],m[1],m[2]).d<r*r)continue;
    var t=fluxo(fl,p[0],p[1],p[2],m[0],m[1],m[2]),s={p:p,n:m,t:t,l:[t[1]*m[2]-t[2]*m[1],t[2]*m[0]-t[0]*m[2],t[0]*m[1]-t[1]*m[0]],o:[R(),R()]};k=ch(cel(p[0]),cel(p[1]),cel(p[2]));(H[k]=H[k]||[]).push(s);S.push(s);
  }
  for(i=0;i<n;i+=3){
    var d=[0,1,2].map(function(q){return ix?ix.getX(i+q):i+q}),md=function(at,f){return (at[f](d[0])+at[f](d[1])+at[f](d[2]))/3},b=perto(md(P,'getX'),md(P,'getY'),md(P,'getZ'),md(N,'getX'),md(N,'getY'),md(N,'getZ')).s||S[0];
    for(j=0;j<3;j++){var x=P.getX(d[j])-b.p[0],y=P.getY(d[j])-b.p[1],z=P.getZ(d[j])-b.p[2];U[(i+j)*2]=(x*b.l[0]+y*b.l[1]+z*b.l[2])/esc+b.o[0];U[(i+j)*2+1]=(x*b.t[0]+y*b.t[1]+z*b.t[2])/esc+b.o[1]}
  }
  return U;
}
/* Planta as mechas na malha pronta (depois da sombra, pra herdar a dela). Uma malha filha por peça. */
var MAXMECHAS=10000;
function plantarPelo(root,warns){
  var L=[];root.traverse(function(o){if(o.isMesh&&o.userData.pelo&&o.userData.pelo.dens>0)L.push(o)});
  L.forEach(function(o){
    var fl=o.userData.pelo,g=o.geometry,P=g.attributes.position,N=g.attributes.normal,K=g.attributes.color,ix=g.index,n=ix?ix.count:P.count,R=rng(fl.semente),i,k,far=1e-6,de=fl.de&&fl.de.slice(),ev=fl.evitar;
    /* a cópia espelhada já vem com a malha virada: o campo vira junto */
    (o.userData.esp||'').split('').forEach(function(e){var q='xyz'.indexOf(e),v=function(a){a=a.slice();a[q]*=-1;return a};if(de)de=v(de);ev=ev.map(v);fl=Object.assign({},fl,{sentido:v(fl.sentido)})});
    fl=Object.assign({},fl,{de:de});
    if(de)for(i=0;i<P.count;i++)far=Math.max(far,Math.hypot(P.getX(i)-de[0],P.getY(i)-de[1],P.getZ(i)-de[2]));
    var comp=function(x,y,z){if(!de)return fl.c[1];var t=clamp01(Math.hypot(x-de[0],y-de[1],z-de[2])/far);t=t*t*(3-2*t);return fl.c[0]+(fl.c[1]-fl.c[0])*t};
    var T=[],soma=0,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    for(i=0;i<n;i+=3){
      var d=[0,1,2].map(function(q){return ix?ix.getX(i+q):i+q});a.fromBufferAttribute(P,d[0]);b.fromBufferAttribute(P,d[1]);c.fromBufferAttribute(P,d[2]);
      var mx=(a.x+b.x+c.x)/3,my=(a.y+b.y+c.y)/3,mz=(a.z+b.z+c.z)/3,l=comp(mx,my,mz),q=b.sub(a).cross(c.sub(a)).length()/2/(l*l*.5)*3.4*fl.dens;T.push([d,q]);soma+=q;
    }
    var f=Math.min(1,MAXMECHAS/soma),V=[],M=[],U=[],C=[],I=[];if(f<.5)warns.push('"'+o.name+'": o pelo pedia '+Math.round(soma)+' mechas, pus '+MAXMECHAS+' mais largas. Aumente o "comprimento" ou divida a peça.');
    var larg=1/Math.sqrt(f);/* faltou mecha: cada uma cobre mais */
    T.forEach(function(t){
      var q=t[1]*f;q=Math.floor(q)+(R()<q-Math.floor(q)?1:0);
      while(q-->0){
        var s=Math.sqrt(R()),w=R(),B=[1-s,s*(1-w),s*w],m=function(at,z){return B[0]*at.array[t[0][0]*at.itemSize+z]+B[1]*at.array[t[0][1]*at.itemSize+z]+B[2]*at.array[t[0][2]*at.itemSize+z]},p=[m(P,0),m(P,1),m(P,2)],nn=[m(N,0),m(N,1),m(N,2)],h=Math.hypot(nn[0],nn[1],nn[2])||1;nn=nn.map(function(v){return v/h});
        if(ev.some(function(e){return Math.hypot(p[0]-e[0],p[1]-e[1],p[2]-e[2])<e[3]}))continue;
        var u=fluxo(fl,p[0],p[1],p[2],nn[0],nn[1],nn[2]),g0=(R()-.5)*.5,cs=Math.cos(g0),sn=Math.sin(g0),lx=[u[1]*nn[2]-u[2]*nn[1],u[2]*nn[0]-u[0]*nn[2],u[0]*nn[1]-u[1]*nn[0]],dir=u.map(function(v,z){return v*cs+lx[z]*sn}),lat=lx.map(function(v,z){return v*cs-u[z]*sn}),
          co=comp(p[0],p[1],p[2])*(.7+.65*R()),la=co*(co>.018?.2:.3)*larg,ev1=co*(.06+fl.lev*(.35+.5*R())),seg=co>.018?2:1,o0=V.length/3,cu=Math.floor(R()*4)/4,vi=R()<.5,br=.88+.12*R(),so=K?[m(K,0)/255,m(K,1)/255,m(K,2)/255]:[1,1,1];
        for(k=0;k<=seg;k++){
          var e=k/seg,al=ev1*Math.sin(e*1.9)/Math.sin(1.571)-co*.03*(1-e);
          var bico=seg===1&&k===1;/* mecha curta é um triângulo: acaba em ponta e pesa menos */
          for(var z=bico?0:-1;z<2;z+=2){
            for(var y=0;y<3;y++){V.push(p[y]+dir[y]*co*e*.97+nn[y]*al+lat[y]*la*z);M.push(nn[y]*.93+dir[y]*.18+lat[y]*z*.22)}
            U.push(cu+(bico?.125:(z>0)!==vi?.249:.001),e*.995);var cc=255*br*(.86+.14*e);C.push(Math.round(cc*so[0]),Math.round(cc*so[1]),Math.round(cc*so[2]),255);
          }
          if(bico)I.push(o0,o0+1,o0+2);else if(k)I.push(o0+k*2-2,o0+k*2-1,o0+k*2,o0+k*2-1,o0+k*2+1,o0+k*2);/* frente pra fora: no verso o visualizador inverte a luz e a mecha sai preta */
        }
      }
    });
    if(!I.length)return;
    var x=new THREE.BufferGeometry();x.setAttribute('position',new THREE.Float32BufferAttribute(V,3));x.setAttribute('normal',new THREE.Float32BufferAttribute(M,3));x.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));x.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(C),4,true));x.setIndex(I);
    var nome=o.material.name,pt=o.userData.pintura,id=nome+'~mecha'+(pt?o.material.uuid:'');
    if(!MATS[id]){var mt=MATS[id]=new THREE.MeshStandardMaterial({color:(pt?o.material:getMat(nome)).color.clone(),map:mechaTex(),alphaTest:.42,side:THREE.DoubleSide,roughness:.82,metalness:0,vertexColors:true});mt.name=nome+'_mecha'}
    var r=new THREE.Mesh(x,MATS[id]);r.name=o.name+'_pelo';r.userData.mechas=true;o.add(r);
  });
}
/* ---------- tufos: pelo grosso esculpido (estatueta, juba, bicho de desenho). Cada mecha é um tubo gordo: raiz enterrada, barriga, ponta ---------- */
var MAXTUFOS=1500;
function lerTufos(p){
  var d=p.tufos===true?{}:p.tufos;if(!d||typeof d!=='object')return null;
  var par=function(v,pad){return [].concat(Array.isArray(v)?v.slice(0,2):[v,v]).map(function(x){return Math.max(.002,Math.min(1,num(x,pad)))})},c=par(d.comprimento,.05),pts=function(l,n){return (Array.isArray(l)?l:[]).filter(function(q){return Array.isArray(q)&&q.length>=n}).map(function(q){return q.map(Number)})},ev=pts(d.evitar,4),cam=pts(d.caminho,3),k='xyz'.indexOf(p.simetria===true?'x':p.simetria||'?');
  if(k>=0)ev=ev.concat(ev.map(function(q){q=q.slice();q[k]*=-1;return q}));
  return {c:c.length>1?c:[c[0],c[0]],l:d.largura!=null?par(d.largura,.02):null,de:Array.isArray(d.de)?arr3(d.de,0):null,sentido:Array.isArray(d.sentido)?arr3(d.sentido,0):[0,-1,-.15],caminho:cam.length>1?cam:null,dens:Math.max(.2,Math.min(3,num(d.densidade,1))),lev:clamp01(num(d.levantar,.4)),curva:clamp01(num(d.curva,.3)),riscos:clamp01(num(d.riscos,.7)),evitar:ev,semente:num(d.semente,5)};
}
/* Sentido na superfície. Com "caminho", é o do trecho mais perto da linha. */
function rumoTufo(fl,p,n){
  if(!fl.caminho)return fluxo(fl,p[0],p[1],p[2],n[0],n[1],n[2]);
  var m=1e9,s=null;for(var i=1;i<fl.caminho.length;i++){var a=fl.caminho[i-1],b=fl.caminho[i],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1e-9,t=clamp01(((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/l2),e=Math.hypot(a[0]+d[0]*t-p[0],a[1]+d[1]*t-p[1],a[2]+d[2]*t-p[2]);if(e<m){m=e;s=d}}
  return fluxo({sentido:s},p[0],p[1],p[2],n[0],n[1],n[2]);
}
/* Ponto da malha mais perto de um lugar. Triângulos guardados em caixinhas, senão cada mecha varreria o corpo inteiro. */
function pertoDaMalha(P,N,T,cel){
  var H={},ch=function(a,b,c){return a+','+b+','+c},f=function(v){return Math.floor(v/cel)};
  T.forEach(function(t,q){var lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];t.forEach(function(i){for(var j=0;j<3;j++){var v=P.array[i*3+j];lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v)}});for(var a=f(lo[0]);a<=f(hi[0]);a++)for(var b=f(lo[1]);b<=f(hi[1]);b++)for(var c=f(lo[2]);c<=f(hi[2]);c++){var k=ch(a,b,c);(H[k]=H[k]||[]).push(q)}});
  var tri=new THREE.Triangle(),v=new THREE.Vector3(),o=new THREE.Vector3(),w=new THREE.Vector3();
  return function(p){
    var m=1e9,r=null,A=f(p[0]),B=f(p[1]),C=f(p[2]),R=1,visto={};v.set(p[0],p[1],p[2]);
    for(;R<4&&!r;R++)for(var a=-R;a<=R;a++)for(var b=-R;b<=R;b++)for(var c=-R;c<=R;c++)(H[ch(A+a,B+b,C+c)]||[]).forEach(function(q){
      if(visto[q])return;visto[q]=1;var t=T[q];tri.a.fromBufferAttribute(P,t[0]);tri.b.fromBufferAttribute(P,t[1]);tri.c.fromBufferAttribute(P,t[2]);tri.closestPointToPoint(v,o);var d=o.distanceToSquared(v);if(d<m){m=d;tri.getBarycoord(o,w);r={t:t,p:o.toArray(),b:[w.x,w.y,w.z]}}});
    if(!r)return null;r.d=Math.sqrt(m);r.n=mistura(N,r.t,r.b);return r;
  };
}
function mistura(at,t,b){var s=at.itemSize,r=[0,1,2].map(function(j){return at.array[t[0]*s+j]*b[0]+at.array[t[1]*s+j]*b[1]+at.array[t[2]*s+j]*b[2]}),l=at.normalized?255:Math.hypot(r[0],r[1],r[2])||1;return r.map(function(v){return v/l})}
/* perfil da mecha: onde fica cada anel (0 = raiz, 1 = ponta), a largura, quanto afunda e quanto sobe, e o tom (o vão entre as mechas é escuro) */
/* nasce larga e funda e sai aos poucos, como presa: raiz estreita à vista vira pétala */
var TUFO=[[-.14,.86,-2,0,.46],[.05,1,-1.2,0,.58],[.27,1,-.5,.1,.82],[.54,.84,-.08,.4,.96],[.8,.52,0,.74,1]],TUFO_LADOS=8;
function plantarTufos(root,warns){
  var L=[];root.traverse(function(o){if(o.isMesh&&o.userData.tufosDe)L.push(o)});
  L.forEach(function(o){
    var fl=o.userData.tufosDe,g=o.geometry,P=g.attributes.position,N=g.attributes.normal,K=g.attributes.color,ix=g.index,n=ix?ix.count:P.count,R=rng(fl.semente),i,j,k,far=1e-6;
    /* a cópia espelhada já vem com a malha virada: o campo vira junto */
    (o.userData.esp||'').split('').forEach(function(e){var q='xyz'.indexOf(e),v=function(a){a=a.slice();a[q]*=-1;return a};fl=Object.assign({},fl,{sentido:v(fl.sentido),de:fl.de&&v(fl.de),evitar:fl.evitar.map(v),caminho:fl.caminho&&fl.caminho.map(v)})});
    var de=fl.de;if(de)for(i=0;i<P.count;i++)far=Math.max(far,Math.hypot(P.getX(i)-de[0],P.getY(i)-de[1],P.getZ(i)-de[2]));
    var T=[],soma=0,aresta=0,quer=0,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),
      longe=function(p){if(!de)return 1;var t=clamp01(Math.hypot(p[0]-de[0],p[1]-de[1],p[2]-de[2])/far);return t*t*(3-2*t)},
      med=function(p){var t=longe(p),co=fl.c[0]+(fl.c[1]-fl.c[0])*t;return [co,fl.l?fl.l[0]+(fl.l[1]-fl.l[0])*t:co*.44]},ESP=.31/Math.sqrt(fl.dens),LADO=.64/Math.sqrt(fl.dens);
    for(i=0;i<n;i+=3){
      var d=[0,1,2].map(function(q){return ix?ix.getX(i+q):i+q});a.fromBufferAttribute(P,d[0]);b.fromBufferAttribute(P,d[1]);c.fromBufferAttribute(P,d[2]);
      var ar=b.clone().sub(a).cross(c.clone().sub(a)).length()/2;if(!(ar>1e-12))continue;
      var m=med([(a.x+b.x+c.x)/3,(a.y+b.y+c.y)/3,(a.z+b.z+c.z)/3]);aresta=Math.max(aresta,a.distanceTo(b));soma+=ar;quer+=ar/(m[0]*ESP*m[1]*LADO)*.68;/* sorteado sem encostar, só cabe isso */T.push(d);d.s=soma;
    }
    if(!T.length)return;
    var f=Math.max(1,Math.sqrt(quer/MAXTUFOS));if(f>1.15)warns.push('"'+o.name+'": os tufos pediam '+Math.round(quer)+' mechas, pus '+MAXTUFOS+' maiores. Aumente o "comprimento" ou divida a peça.');
    var cel=Math.max(fl.c[0],fl.c[1])*f*Math.max(ESP,.3),perto=pertoDaMalha(P,N,T,Math.max(cel*.7,Math.min(aresta,cel*2),1e-3)),G={},F=[],vezes=Math.min(60000,Math.ceil(quer/f/f*30)+400);
    /* sorteia lugares e fica com os que não caem em cima de outra mecha: mais juntas de lado, mais soltas no comprimento */
    for(k=0;k<vezes&&F.length<MAXTUFOS;k++){
      var alvo=R()*soma,lo=0,hi=T.length-1;while(lo<hi){var md=lo+hi>>1;if(T[md].s<alvo)lo=md+1;else hi=md}
      var t=T[lo],s=Math.sqrt(R()),w=R(),B=[1-s,s*(1-w),s*w],p=[0,1,2].map(function(q){return P.array[t[0]*3+q]*B[0]+P.array[t[1]*3+q]*B[1]+P.array[t[2]*3+q]*B[2]});
      if(fl.evitar.some(function(e){return Math.hypot(p[0]-e[0],p[1]-e[1],p[2]-e[2])<e[3]}))continue;
      var nn=mistura(N,t,B),u=rumoTufo(fl,p,nn),q0=med(p),co=q0[0]*f,la=q0[1]*f,lat=[u[1]*nn[2]-u[2]*nn[1],u[2]*nn[0]-u[0]*nn[2],u[0]*nn[1]-u[1]*nn[0]],C=p.map(function(v){return Math.floor(v/cel)}),bate=false;
      for(i=-1;i<2&&!bate;i++)for(j=-1;j<2&&!bate;j++)for(var z=-1;z<2&&!bate;z++)bate=(G[(C[0]+i)+','+(C[1]+j)+','+(C[2]+z)]||[]).some(function(h){
        var x=h.p[0]-p[0],y=h.p[1]-p[1],e=h.p[2]-p[2],A=(x*u[0]+y*u[1]+e*u[2])/(co*ESP),D=(x*lat[0]+y*lat[1]+e*lat[2])/(la*LADO);return A*A+D*D<1&&h.n[0]*nn[0]+h.n[1]*nn[1]+h.n[2]*nn[2]>0});
      if(bate)continue;var ke=C.join(),h={p:p,n:nn,u:u,lat:lat,co:co*(.86+.28*R()),la:la*(.9+.2*R()),t:t,B:B};(G[ke]=G[ke]||[]).push(h);F.push(h);
    }
    var S=TUFO_LADOS,nv=TUFO.length*(S+1)+2,V=new Float32Array(F.length*nv*3),U=new Float32Array(F.length*nv*2),Q=new Uint8Array(F.length*nv*4),I=[],o0=0;
    F.forEach(function(h){
      var L=h.co,w=h.la/2,al=h.la*.37,cv=(R()-.5)*fl.curva*1.3,sobe=fl.lev*L*.5,br=.86+.14*R(),so=K?mistura(K,h.t,h.B):[1,1,1],esc=Math.max(.02,L*2.6),u0=R(),v0=R();
      /* três apoios na pele e uma parábola por eles: colar anel por anel na superfície facetada faz a mecha tremer */
      var ap=function(x){var q=h.p.map(function(v,j){return v+h.u[j]*L*x}),z=perto(q);return !z||z.d>L*.6?{p:q,n:h.n}:{p:q.map(function(v,j){return z.p[j]+(v-z.p[j])*.25}),n:z.n}},p1=ap(.5),p2=ap(1),
        eixo=function(x){var A=(2*x-1)*(x-1),B=4*x*(1-x),C=x*(2*x-1);return new THREE.Vector3().fromArray([0,1,2].map(function(j){return h.p[j]*A+p1.p[j]*B+p2.p[j]*C+h.lat[j]*cv*L*x*Math.abs(x)}))},
        pele=function(x){x=clamp01(x);return new THREE.Vector3().fromArray([0,1,2].map(function(j){return h.n[j]*(1-x)+p2.n[j]*x})).normalize()};
      var poe=function(i,v,tom,uu,vv){V[i*3]=v.x;V[i*3+1]=v.y;V[i*3+2]=v.z;U[i*2]=uu;U[i*2+1]=vv;for(var j=0;j<3;j++)Q[i*4+j]=Math.round(255*clamp01(so[j]*tom*br));Q[i*4+3]=255};
      poe(o0,eixo(-.2).addScaledVector(pele(0),-al*2.2),.4,u0,v0);
      TUFO.forEach(function(r,a){
        var x=r[0],nn=pele(x),ta=eixo(x+.03).sub(eixo(x-.03)).addScaledVector(nn,sobe*.06*(x>0?1:0)).normalize(),la=ta.clone().cross(nn).normalize(),up=la.clone().cross(ta),ce=eixo(x).addScaledVector(nn,r[2]*al+r[3]*sobe);
        for(var j=0;j<=S;j++){var an=(j/S-.25)*Math.PI*2,cs=Math.cos(an),sn=Math.sin(an);poe(o0+1+a*(S+1)+j,ce.clone().addScaledVector(la,cs*w*r[1]).addScaledVector(up,sn*al*r[1]),r[4]*(sn<-.3?.6:sn<.2?.86:1),u0+j/S*Math.PI*(w+al)/esc,v0+L*x/esc)}
      });
      poe(o0+nv-1,eixo(1.02).addScaledVector(pele(1),sobe),1,u0+.5*Math.PI*(w+al)/esc,v0+L/esc);
      for(var j=0;j<S;j++){I.push(o0,o0+1+j,o0+2+j);for(var a=0;a<TUFO.length-1;a++){var q=o0+1+a*(S+1)+j;I.push(q,q+S+1,q+1,q+1,q+S+1,q+S+2)}var e=o0+1+(TUFO.length-1)*(S+1)+j;I.push(e,o0+nv-1,e+1)}
      o0+=nv;
    });
    if(!I.length)return;
    var x=new THREE.BufferGeometry();x.setAttribute('position',new THREE.BufferAttribute(V,3));x.setAttribute('uv',new THREE.BufferAttribute(U,2));x.setAttribute('color',new THREE.BufferAttribute(Q,4,true));x.setIndex(I);x.computeVertexNormals();
    var NN=x.attributes.normal;for(i=0;i<F.length;i++)for(j=0;j<TUFO.length;j++){var ia=i*nv+1+j*(S+1),ib=ia+S,sx=NN.getX(ia)+NN.getX(ib),sy=NN.getY(ia)+NN.getY(ib),sz=NN.getZ(ia)+NN.getZ(ib),sl=Math.hypot(sx,sy,sz)||1;NN.setXYZ(ia,sx/sl,sy/sl,sz/sl);NN.setXYZ(ib,sx/sl,sy/sl,sz/sl)}/* a emenda do tubo some */
    var nome=o.material.name,pt=o.userData.pintura,id=nome+'~tufos'+Math.round(fl.riscos*20)+(pt?o.material.uuid:'');
    if(!MATS[id]){
      var bs=pt?o.material:getMat(nome),mt=MATS[id]=bs.clone();mt.name=nome+'_tufos';mt.vertexColors=true;mt.map=mt.normalMap=mt.roughnessMap=mt.metalnessMap=null;if((MATDEF[nome]||{}).r!=null)mt.roughness=MATDEF[nome].r;
      if(fl.riscos>0){var tx=textureTex({tipo:'pelo',img:false,forca:fl.riscos,giro:false,semente:91,relevo:.45},0,0,mt.roughness,mt.color,mt.metalness);mt.map=tx.cor;if(tx.relevo)mt.normalMap=tx.relevo}
    }
    var r=new THREE.Mesh(x,MATS[id]);r.name=o.name+'_tufos';r.userData.tufos={n:F.length,v:nv,lados:S};o.add(r);
  });
}
/* ---------- pintura: manchas de cor macias na própria peça, gravadas nos vértices ---------- */
/* A cor de vértice só escurece: o material fica com o maior valor de cada canal, e cada ponto desce até a cor dele. Roda depois da sombra e multiplica a dela. */
function lerPintura(p,warns){
  var k='xyz'.indexOf(p.simetria===true?'x':p.simetria||'?'),L=[];
  [].concat(p.pintura||[]).forEach(function(d,i){
    var h=d&&typeof d==='object'?parseHex(PAL[d.cor]||d.cor):null;if(!h||!Array.isArray(d.pos)){warns.push('"'+(p.nome||p.tipo)+'": pintura '+(i+1)+' precisa de "pos":[x,y,z] e "cor":"#rrggbb".');return}
    var r=(Array.isArray(d.raio)?d.raio:[d.raio,d.raio,d.raio]).map(function(v){return Math.max(1e-4,num(v,.05))}),q={p:arr3(d.pos,0),r:r.length>2?r:[r[0],r[0],r[0]],c:h.hex,f:clamp01(num(d.forca,1)),b:Math.max(.02,clamp01(num(d.borda,.7)))};
    L.push(q);if(k>=0&&Math.abs(q.p[k])>1e-6){q=Object.assign({},q,{p:q.p.slice()});q.p[k]*=-1;L.push(q)}
  });
  return L.length?L:null;
}
function pintar(root){
  root.traverse(function(o){
    if(!o.isMesh||!(o.userData.pintura||o.geometry.attributes.tinta))return;
    var TT=o.geometry.attributes.tinta,/* cor já calculada por vértice, como múltiplo da cor do material */m=o.material,c0=m.color,g=o.geometry,P=g.attributes.position,K=g.attributes.color,n=P.count,X=[c0.r,c0.g,c0.b],F=new Float32Array(n*3),C=new Uint8Array(n*4),i,j,
      L=(o.userData.pintura||[]).map(function(q){var c=lin(q.c),p=q.p.slice();(o.userData.esp||'').split('').forEach(function(e){p['xyz'.indexOf(e)]*=-1});return {p:p,r:q.r,b:q.b,f:q.f,c:[c.r,c.g,c.b]}});
    L.forEach(function(q){for(j=0;j<3;j++)X[j]=Math.max(X[j],q.c[j],1e-4)});
    if(TT)for(i=0;i<n;i++){X[0]=Math.max(X[0],c0.r*TT.array[i*3]);X[1]=Math.max(X[1],c0.g*TT.array[i*3+1]);X[2]=Math.max(X[2],c0.b*TT.array[i*3+2])}
    for(i=0;i<n;i++){
      var c=TT?[c0.r*TT.array[i*3],c0.g*TT.array[i*3+1],c0.b*TT.array[i*3+2]]:[c0.r,c0.g,c0.b];
      L.forEach(function(q){var d=Math.hypot((P.getX(i)-q.p[0])/q.r[0],(P.getY(i)-q.p[1])/q.r[1],(P.getZ(i)-q.p[2])/q.r[2]);if(d>=1)return;var t=clamp01((1-d)/q.b);t=t*t*(3-2*t)*q.f;for(var j=0;j<3;j++)c[j]+=(q.c[j]-c[j])*t});
      for(j=0;j<3;j++)C[i*4+j]=Math.round(255*c[j]/X[j]*(K?K.getX(i)/255:1));C[i*4+3]=255;
    }
    g.setAttribute('color',new THREE.BufferAttribute(C,4,true));if(TT)g.deleteAttribute('tinta');
    var id=m.name+'~pintura'+m.uuid+X.map(function(v){return Math.round(v*1e4)}).join('_');
    if(!MATS[id]){var t=MATS[id]=m.clone();t.name=m.name;t.vertexColors=true;t.color.setRGB(X[0],X[1],X[2]);t.userData=Object.assign({},m.userData,{corLisa:m.userData.corLisa||{r:c0.r,g:c0.g,b:c0.b}})}/* o FBX vai com a cor da peça */
    o.material=MATS[id];
  });
}
/* ---------- manchas: tom que varia suave pela superfície (sujeira, desbotado, desgaste), sem retalho por triângulo ---------- */
/* Textura de ruído que emenda nas bordas (repete sem costura) e a peça projetada nela pelos 3 planos: serve em caixa de 8 vértices e em pedra lisa. Vai no GLB como textura comum. */
var MANCHA={};
function stainTex(amt){
  var key=Math.round(amt*20);if(MANCHA[key])return MANCHA[key];
  var W=128,px=new Uint8Array(W*W*4),R=rng(41),G=[8,16,32].map(function(c){var g=[];for(var i=0;i<c*c;i++)g.push(R());return {c:c,g:g}}),Q=[];for(var i=0;i<64;i++)Q.push(R());
  var sm=function(t){return t*t*(3-2*t)},s8=function(v){v=clamp01(v);return Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055))};
  var val=function(o,u,v){var c=o.c,x=u*c,y=v*c,X=Math.floor(x),Y=Math.floor(y),fx=sm(x-X),fy=sm(y-Y),at=function(a,b){return o.g[((b%c+c)%c)*c+((a%c+c)%c)]};
    return at(X,Y)+(at(X+1,Y)-at(X,Y))*fx+((at(X,Y+1)+(at(X+1,Y+1)-at(X,Y+1))*fx)-(at(X,Y)+(at(X+1,Y)-at(X,Y))*fx))*fy};
  for(var y=0;y<W;y++)for(var x=0;x<W;x++){
    var u=x/W,v=y/W,n=val(G[0],u,v)*.55+val(G[1],u,v)*.3+val(G[2],u,v)*.15,d=clamp01((n-.38)*1.9),L=1-amt*(.25+.9*d*d),q=(val(G[0],u+.37,v+.61)-.5)*amt*.35,o=(y*W+x)*4;
    px[o]=s8(L*(1+q));px[o+1]=s8(L);px[o+2]=s8(L*(1-q*1.4));px[o+3]=255;
  }
  var t=new THREE.DataTexture(px,W,W,THREE.RGBAFormat);t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return MANCHA[key]=t;
}
function stainMesh(m,amt,size,seed,modo){
  var k=m.material.name,id=k+'~manchas'+Math.round(amt*20),volta=Math.max(.002,size)*8;
  if(!m.userData.veste||!m.geometry.attributes.uv)encaixar(m,volta,seed,modo);
  if(!MATS[id]){MATS[id]=m.material.clone();MATS[id].name=k;MATS[id].map=stainTex(amt)}
  m.material=MATS[id];
}
/* ---------- facetado: cada triângulo chapado, com os vértices levemente fora do lugar ---------- */
function facetGeo(g,forca,seed){
  var p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count,ids={},at=[],T=[],i,k;
  for(i=0;i<n;i++){var v=ix?ix.getX(i):i,x=p.getX(v),y=p.getY(v),z=p.getZ(v),key=Math.round(x*1e4)+','+Math.round(y*1e4)+','+Math.round(z*1e4);if(ids[key]==null){ids[key]=at.length;at.push([x,y,z,1e9])}T.push(ids[key])}
  for(i=0;i<n;i+=3)for(k=0;k<3;k++){var a=at[T[i+k]],b=at[T[i+(k+1)%3]];if(a===b)continue;var l=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);a[3]=Math.min(a[3],l);b[3]=Math.min(b[3],l)}
  /* o desvio é uma fração da menor aresta vizinha: nunca vira um triângulo do avesso */
  var R=rng(seed);at.forEach(function(q){var m=forca*.36*(q[3]<1e9?q[3]:0);for(var c=0;c<3;c++)q[c]+=(R()-.5)*m});
  var V=[];for(i=0;i<n;i+=3){var A=T[i],B=T[i+1],D=T[i+2];if(A===B||B===D||A===D)continue;[A,B,D].forEach(function(q){V.push(at[q][0],at[q][1],at[q][2])})}
  var r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.Float32BufferAttribute(V,3));r.computeVertexNormals();return r;
}
/* Quem já é chapado (rachada), emite luz ou não pode perder o desenho fica de fora; organico tem o próprio modo facetado */
var SEMFACE={humano:1,led:1,tela:1,rachada:1,organico:1,decalque:1},SEMFACE_COR={led:1,tela:1,rachada:1,decalque:1},SEMDESVIO={lamina:1,contorno:1,extrusao:1,grade:1,moldura:1,vidro:1};
function facetForce(v){return v===true?.5:v===false||v==null?null:isFinite(Number(v))?clamp01(Number(v)):null}
function makePart(t,dim,lados,ch,mk,soft,seed,p){
  var m;
  switch(t){
    case 'cilindro':{var r=dim(0,.05);return new THREE.Mesh(new THREE.CylinderGeometry(r,r,dim(1,.1),lados),getMat(mk))}
    case 'cone':return new THREE.Mesh(new THREE.CylinderGeometry(.001,dim(0,.05),dim(1,.1),lados),getMat(mk));
    case 'esfera':return new THREE.Mesh(new THREE.SphereGeometry(dim(0,.05),lados,Math.max(4,Math.round(lados/2))),getMat(mk));
    case 'folhagem':return new THREE.Mesh(organicFoliageGeo(dim(0,.35),dim(1,.28),dim(2,1),seed||7,lados),getMat(mk));
    case 'organico':return new THREE.Mesh(organicBlobGeo(dim(0,.2),dim(1,.2),dim(2,.2),seed||11,lados,p.facetado===true),getMat(mk));
    case 'massa':return new THREE.Mesh(massaGeo(p),getMat(mk));
    case 'curva':return new THREE.Mesh(curveGeo(p,dim(0,.025),lados),getMat(mk));
    case 'varredura':return new THREE.Mesh(sweepGeo(p),getMat(mk));
    case 'decalque':{
      var dt=decalTex(p),dw=dim(0,0),dh=dim(1,0);if(!dw&&!dh)dw=.1;if(!dw)dw=dh*dt.w/dt.h;if(!dh)dh=dw*dt.h/dt.w;
      var dm=new THREE.MeshStandardMaterial({color:0xffffff,map:dt.t,alphaTest:.5,roughness:num(p.rugosidade,.7),metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});dm.name='decalque_'+slug(p.nome||'sem_nome');
      return new THREE.Mesh(new THREE.PlaneGeometry(dw,dh),dm)}
    case 'cinta':return new THREE.Mesh(strapGeo(p,dim(0,.02),dim(1,.002)),getMat(mk));
    case 'tronco':return new THREE.Mesh(trunkGeo(p,dim(0,.06),lados,dim(1,.72),seed||5),getMat(mk));
    case 'folhas':return new THREE.Mesh(leafClusterGeo(dim(0,.12),dim(1,.3),dim(2,6),seed||3,rad(num(p.inclinacao,55)),num(p.curvatura,.4)),getMat(mk));
    case 'rocha':return new THREE.Mesh(rockGeo(dim(0,.3),dim(1,.2),dim(2,.3),seed||9,Math.max(0,Math.min(1,num(p.irregular,.5))),p.borda==='redonda'),getMat(mk));
    case 'contorno':return new THREE.Mesh(freeContourGeo(p.contorno||[],dim(2,.04),p.arredondar),getMat(mk));
    case 'folha':return new THREE.Mesh(leafGeo(dim(0,.12),dim(1,.3),num(p.curvatura,0)),getMat(mk));
    case 'toro':{var tg=new THREE.TorusGeometry(dim(0,.1),dim(1,.01),8,Math.max(12,lados)),tu=tg.attributes.uv,tm=[],tl=2*Math.PI*dim(0,.1);for(var ti=0;ti<tu.count;ti++)tm.push(tu.getX(ti)*tl,tl,tu.getY(ti),2*Math.PI*dim(1,.01));tg.setAttribute('uvm',new THREE.Float32BufferAttribute(tm,4));return new THREE.Mesh(tg,getMat(mk))}
    case 'led':{var lr=dim(0,.012),g=new THREE.CylinderGeometry(lr,lr,lr*.8,10);g.rotateX(Math.PI/2);
      return new THREE.Mesh(g,getMat(/^led_/.test(mk)?mk:'led_verde'))}
    case 'tela':return new THREE.Mesh(chamferBox(dim(0,.2),dim(1,.12),dim(2,.01),0),getMat('tela'));
    case 'vidro':return new THREE.Mesh(chamferBox(dim(0,.2),dim(1,.2),dim(2,.02),ch,soft),getMat('vidro'));
    case 'afunilada':return new THREE.Mesh(taperGeo(dim(0,.2),dim(1,.2),dim(2,.2),p.topo,num(p.parede,0),ch),getMat(mk));
    case 'aneis':case 'malha':{var lg=t==='aneis'?ringsGeo(p):meshGeo(p),lm=new THREE.Mesh(p.facetado===false?crease(lg,50):lg,getMat(mk));lm.userData.aberta=lg.userData.aberta;return lm}
    case 'lamina':return new THREE.Mesh(bladeGeo(p),getMat(mk));
    case 'almofada':return new THREE.Mesh(cushionGeo(dim(0,.5),dim(1,.15),dim(2,.5),num(p.estufamento,.4)),getMat(mk));
    case 'moldura':return new THREE.Mesh(frameGeo(dim(0,.2),dim(1,.2),dim(2,.05),num(p.parede,.02),num(p.fundo,0),ch),getMat(mk));
    case 'engrenagem':{var er=dim(0,.1);return new THREE.Mesh(gearGeo(er,dim(1,.03),num(p.dentes,12),num(p.dente,er*.2),num(p.furo,0)),getMat(mk))}
    case 'grade':{
      var gw=dim(0,.2),gh=dim(1,.2),gd=dim(2,.02),n=Math.max(2,Math.min(30,Math.round(dim(3,6)))),grp=new THREE.Group(),sh=gh/(2*n);
      for(var i=0;i<n;i++){var s=new THREE.Mesh(new THREE.BoxGeometry(gw,sh,gd),getMat(mk));s.position.y=-gh/2+(i+.5)*gh/n;s.name='ripa_'+(i+1);grp.add(s)}
      return grp;
    }
    default:return new THREE.Mesh(chamferBox(dim(0,.1),dim(1,.1),dim(2,.1),ch,soft),getMat(mk));
  }
}
/* ---------- operadores livres: varredura, deformar, voxelizar, distribuir ---------- */
/* Valor numa lista esticada de t=0 a t=1 (número solto = constante) */
function naLista(l,t,d){
  if(!Array.isArray(l))return num(l,d);if(l.length<2)return num(l[0],d);
  t=clamp01(t);var x=t*(l.length-1),i=Math.min(l.length-2,Math.floor(x));return num(l[i],d)+(num(l[i+1],d)-num(l[i],d))*(x-i);
}
/* Escala do perfil num ponto do caminho: número (igual nos dois lados) ou [largura, altura] */
function escalaXY(l,t){var par=Array.isArray(l)&&l.some(Array.isArray);return [0,1].map(function(c){return Math.max(.001,naLista(par?l.map(function(v){return Array.isArray(v)?v[c]:v}):l,t,1))})}
/* Varredura: um perfil 2D qualquer desliza por uma curva, afinando/engrossando e torcendo.
   Perfil no plano local: x = lado, y = cima (em relação a "cima", padrão +Y). */
function sweepGeo(p){
  var prof=(Array.isArray(p.perfil)?p.perfil:[]).map(function(q){return [Number(q&&q[0]),Number(q&&q[1])]});
  if(prof.length<3||prof.some(function(q){return !q.every(isFinite)}))throw new Error('varredura precisa de "perfil" com pelo menos 3 pontos [x,y]');
  if(Math.hypot(prof[0][0]-prof[prof.length-1][0],prof[0][1]-prof[prof.length-1][1])<1e-9)prof.pop();
  if(prof.length<3||prof.length>64)throw new Error('o "perfil" da varredura vai de 3 a 64 pontos');
  if(polyArea(prof)<0)prof.reverse();
  var pts=P3(p.pontos,'varredura'),fecha=!!p.fechada&&pts.length>2,curve=new THREE.CatmullRomCurve3(pts,fecha,'centripetal'),
    seg=Math.max(fecha?8:2,Math.min(200,Math.round(num(p.segmentos,pts.length*8)))),up0=vec3(p.cima,[0,1,0]).normalize(),tor=rad(num(p.torcer,0)),n=prof.length,C=[],V=[],I=[],side=null,par=Array.isArray(p.escala_perfil)&&p.escala_perfil.some(Array.isArray),i,j;
  for(i=0;i<=seg;i++){
    var tan=curve.getTangentAt(i/seg).normalize();
    side=side?side.clone().addScaledVector(tan,-side.dot(tan)):new THREE.Vector3().crossVectors(up0,tan);
    if(side.length()<1e-6)side=new THREE.Vector3().crossVectors(Math.abs(tan.x)<.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1),tan);
    side.normalize();C.push({c:curve.getPointAt(i/seg),t:tan,s:side});
  }
  /* laço fora do plano chega girado: espalha a sobra pelo caminho pra emenda casar */
  var sobra=0;if(fecha){var A=C[0],B=C[seg];sobra=Math.atan2(new THREE.Vector3().crossVectors(B.s,A.s).dot(A.t),B.s.dot(A.s))}
  var ac=[0],pe=0,Mt=[],n1=n+1,comp=curve.getLength(),anel=prof.concat([prof[0]]);
  for(j=0;j<n;j++){pe+=Math.hypot(anel[j+1][0]-anel[j][0],anel[j+1][1]-anel[j][1]);ac.push(pe)}
  for(i=0;i<=seg;i++){
    var q=C[fecha&&i===seg?0:i],t=fecha&&i===seg?0:i/seg,up=new THREE.Vector3().crossVectors(q.t,q.s).normalize(),s=escalaXY(p.escala_perfil,t),g=tor*t+sobra*t,ca=Math.cos(g),sa=Math.sin(g);
    var B=anel.map(function(k){return [k[0]*s[0],k[1]*s[1]]}),real=null;
    /* perfil que muda de proporção: a textura anda em metros de verdade em volta, medida a partir do meio, pra não esticar onde a peça alarga */
    if(par){real=[0];for(j=0;j<n;j++)real.push(real[j]+Math.hypot(B[j+1][0]-B[j][0],B[j+1][1]-B[j][1]));var meio=real[n>>1];real=real.map(function(v){return v-meio})}
    B.forEach(function(k,j){var v=q.c.clone().addScaledVector(q.s,k[0]*ca-k[1]*sa).addScaledVector(up,k[0]*sa+k[1]*ca);V.push(v.x,v.y,v.z);Mt.push(i/seg*comp,fecha?comp:0,real?real[j]:ac[j]/pe,real?0:pe)});
  }
  for(i=0;i<seg;i++)for(j=0;j<n;j++){var a=i*n1+j,b=a+1,i2=(i+1)*n1;I.push(a,b,i2+j,b,i2+j+1,i2+j)}
  if(!fecha)[0,seg].forEach(function(k){var o=V.length/3;for(j=0;j<n;j++){for(var c=0;c<3;c++)V.push(V[(k*n1+j)*3+c]);Mt.push(0,0,0,-1)}
    THREE.ShapeUtils.triangulateShape(prof.map(function(q){return new THREE.Vector2(q[0],q[1])}),[]).forEach(function(q){if(k)I.push(o+q[0],o+q[1],o+q[2]);else I.push(o+q[0],o+q[2],o+q[1])})});
  var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(V,3));geo.setAttribute('uvm',new THREE.Float32BufferAttribute(Mt,4));geo.setIndex(I);
  return crease(geo,42);
}
/* Malhas de um objeto com a matriz de cada uma em relação à origem dele */
function localMeshes(o){
  var out=[];
  (function anda(n,m){
    if(n.isMesh)out.push({m:n,mat:m});
    n.children.forEach(function(c){c.updateMatrix();anda(c,m.clone().multiply(c.matrix))});
  })(o,new THREE.Matrix4());
  return out;
}
/* Leva cada malha pras coordenadas do objeto, passa por fn e devolve pra dela. Grupos, pivôs e animações de dentro ficam intactos. */
function noObjeto(o,fn){
  var vira=function(g){Object.keys(g.attributes).forEach(function(k){var a=g.attributes[k],z=a.itemSize;for(var i=0;i<a.count;i+=3)for(var c=0;c<z;c++){var x=a.array[(i+1)*z+c];a.array[(i+1)*z+c]=a.array[(i+2)*z+c];a.array[(i+2)*z+c]=x}});return g};
  var L=localMeshes(o).map(function(q){var g=q.m.geometry.index?q.m.geometry.toNonIndexed():q.m.geometry.clone();g.applyMatrix4(q.mat);return {m:q.m,mat:q.mat,neg:q.mat.determinant()<0,g:g}});
  L.forEach(function(q){if(q.neg)vira(q.g)});
  var box=new THREE.Box3();L.forEach(function(q){q.g.computeBoundingBox();box.union(q.g.boundingBox)});
  if(box.isEmpty())return;
  L.forEach(function(q){
    var g=fn(q.g,box,q.m);if(!g)return;if(q.neg)vira(g);
    g.applyMatrix4(q.mat.clone().invert());g.boundingBox=g.boundingSphere=null;g.userData=Object.assign({},q.m.geometry.userData,g.userData);q.m.geometry.dispose();q.m.geometry=g;
  });
}
/* Corta os triângulos em fatias ao longo do eixo: sem vértice no meio, uma caixa só inclina em vez de curvar.
   Os cortes caem nos mesmos planos pra todos os triângulos, então a malha segue fechada. */
function fatiar(g,ax,lo,tam,n){
  var ks=Object.keys(g.attributes),A=ks.map(function(k){return g.attributes[k]}),k0=0,cnt=g.attributes.position.count,i,pi=0,maior=0;
  A.forEach(function(a,j){if(ks[j]==='position')k0=pi;pi+=a.itemSize});
  var ch=k0+'xyz'.indexOf(ax),T=[],le=function(i){var r=[];A.forEach(function(a){for(var c=0;c<a.itemSize;c++)r.push(a.array[i*a.itemSize+c])});return r},alt=function(v){return (v[ch]-lo)/tam*n};
  for(i=0;i<cnt;i+=3){var t=[le(i),le(i+1),le(i+2)],h=t.map(alt);maior=Math.max(maior,Math.max.apply(null,h)-Math.min.apply(null,h));T.push(t)}
  if(maior<=1.6)return g;/* já tem vértice de sobra */
  var corta=function(P,lim,sg){var r=[];P.forEach(function(a,i){var b=P[(i+1)%P.length],da=sg*(alt(a)-lim),db=sg*(alt(b)-lim);if(da>=-1e-7)r.push(a);if(da>1e-7&&db<-1e-7||da<-1e-7&&db>1e-7){var u=da/(da-db);r.push(a.map(function(v,c){return v+(b[c]-v)*u}))}});return r};
  var out=A.map(function(){return []});
  T.forEach(function(t){
    var h=t.map(alt),a=Math.min(n-1,Math.max(0,Math.floor(Math.min.apply(null,h)+1e-6))),b=Math.min(n,Math.max(a+1,Math.ceil(Math.max.apply(null,h)-1e-6)));
    for(var k=a;k<b;k++){
      var P=t;if(k>a)P=corta(P,k,1);if(k<b-1&&P.length)P=corta(P,k+1,-1);
      for(var j=1;j+1<P.length;j++)[P[0],P[j],P[j+1]].forEach(function(v){var o=0;A.forEach(function(at,q){for(var c=0;c<at.itemSize;c++)out[q].push(v[o++])})});
    }
  });
  var r=new THREE.BufferGeometry();ks.forEach(function(k,q){r.setAttribute(k,new THREE.Float32BufferAttribute(out[q],A[q].itemSize))});return r;
}
/* deformar: {eixo:"y", afunilar:0.6|[a,b], entortar:[a,b] metros, torcer:graus, ruido:metros, semente}
   Medido ao longo do eixo, da base (0) ao topo (1) da caixa da peça ou do grupo. */
function deformObject(o,d,seed){
  if(!d||typeof d!=='object')return;
  var ax=/^[xyz]$/.test(d.eixo)?d.eixo:'y',ot=['x','y','z'].filter(function(a){return a!==ax}),a0=ot[0],a1=ot[1],
    af=(Array.isArray(d.afunilar)?d.afunilar:[d.afunilar,d.afunilar]).map(function(v){return Math.max(.001,num(v,1))}),ent=Array.isArray(d.entortar)?d.entortar:[d.entortar,0],
    e0=num(ent[0],0),e1=num(ent[1],0),tor=rad(num(d.torcer,0)),rui=Math.max(0,num(d.ruido,0)),sd=num(d.semente,seed||1);
  noObjeto(o,function(g,box){
    var lo=box.min[ax],tam=Math.max(1e-6,box.max[ax]-lo),C=box.getCenter(new THREE.Vector3());
    if(e0||e1||tor)g=fatiar(g,ax,lo,tam,Math.max(3,Math.min(36,Math.ceil(Math.max(Math.sqrt(Math.hypot(e0,e1)/tam/.008),Math.abs(tor)/rad(12))))));/* curva leve pede poucas fatias: o erro fica em 0,2% da altura */
    var forma=function(v){
      var t=(v[ax]-lo)/tam,x=(v[a0]-C[a0])*(1+(af[0]-1)*t)+e0*t*t,y=(v[a1]-C[a1])*(1+(num(af[1],af[0])-1)*t)+e1*t*t,ca=Math.cos(tor*t),sa=Math.sin(tor*t);
      v[a0]=C[a0]+x*ca-y*sa;v[a1]=C[a1]+x*sa+y*ca;return v;
    },treme=function(v){
      return new THREE.Vector3(Math.sin(v.y*23.7+sd*3.1)*Math.cos(v.z*19.3-sd),Math.sin(v.z*21.9-sd*1.7)*Math.cos(v.x*17.7+sd*2.3),Math.sin(v.x*25.3+sd)*Math.cos(v.y*18.1-sd*2.9)).multiplyScalar(rui).add(v);
    };
    var p=g.attributes.position,N=g.attributes.normal,eps=tam*1e-4,v3=function(a,i){return new THREE.Vector3().fromBufferAttribute(a,i)};
    /* a normal acompanha a deformação (dois passinhos na superfície): quem era liso segue liso, quina segue quina */
    var normal=function(v,n,f){var u=new THREE.Vector3(Math.abs(n.x)<.7?1:0,Math.abs(n.x)<.7?0:1,0).cross(n).normalize(),w=n.clone().cross(u),c=f(v.clone());
      var r=f(v.clone().addScaledVector(u,eps)).sub(c).cross(f(v.clone().addScaledVector(w,eps)).sub(c));return r.length()>1e-20?r.normalize():n};
    for(var i=0;i<p.count;i+=3){
      var V=[v3(p,i),v3(p,i+1),v3(p,i+2)],M=[v3(N,i),v3(N,i+1),v3(N,i+2)],Q=V.map(function(v){return forma(v.clone())}),miudo=Math.max(V[0].distanceTo(V[1]),V[1].distanceTo(V[2]),V[2].distanceTo(V[0]))<.08,R=M.map(function(n,k){return normal(V[k],n,rui&&miudo?function(v){return treme(forma(v))}:forma)});
      if(rui){
        var S=Q.map(treme);
        if(!miudo){var fa=function(T){return T[1].clone().sub(T[0]).cross(T[2].clone().sub(T[0])).normalize()},gira=new THREE.Quaternion().setFromUnitVectors(fa(Q),fa(S));R.forEach(function(n){n.applyQuaternion(gira)})}
        Q=S;
      }
      for(var k=0;k<3;k++){p.setXYZ(i+k,Q[k].x,Q[k].y,Q[k].z);N.setXYZ(i+k,R[k].x,R[k].y,R[k].z)}
    }
    return g;
  });
}
/* voxelizar: a peça vira cubinhos, só com as faces de fora. A medida total fica a da peça, arredondada pro cubinho mais perto. */
var MAXVOX=4000;
function voxelGeo(g,size,orig){
  g.computeBoundingBox();var b=g.boundingBox,ks=['x','y','z'],o=orig||null,i;
  if(!o){o=b.getCenter(new THREE.Vector3());ks.forEach(function(a){o[a]-=Math.max(1,Math.round((b.max[a]-b.min[a])/size))*size/2})}
  var ini=ks.map(function(a){return Math.round((b.min[a]-o[a])/size)}),D=ks.map(function(a,k){return Math.max(1,Math.round((b.max[a]-o[a])/size)-ini[k])});
  if((D[0]+2)*(D[1]+2)*(D[2]+2)>4e5)return null;
  var O=ks.map(function(a,k){return o[a]+ini[k]*size}),X=D[0]+2,XY=X*(D[1]+2),tot=XY*(D[2]+2),c=new Uint8Array(tot),n=0,p=g.attributes.position.array,passo=size*.45;
  var marca=function(x,y,z){
    var a=Math.max(0,Math.min(D[0]-1,Math.floor((x-O[0])/size))),e=Math.max(0,Math.min(D[1]-1,Math.floor((y-O[1])/size))),f=Math.max(0,Math.min(D[2]-1,Math.floor((z-O[2])/size))),q=a+1+(e+1)*X+(f+1)*XY;
    if(!c[q]){c[q]=1;n++}
  };
  for(i=0;i<p.length&&n<=MAXVOX;i+=9){
    var T=[0,3,6].map(function(k){return new THREE.Vector3(p[i+k],p[i+k+1],p[i+k+2])}),L=[T[0].distanceTo(T[1]),T[1].distanceTo(T[2]),T[2].distanceTo(T[0])],m=L.indexOf(Math.max.apply(null,L)),A=T[m],B=T[(m+1)%3],E=T[(m+2)%3];
    var nm=B.clone().sub(A).cross(E.clone().sub(A)),ar=nm.length();if(!(ar>1e-14))continue;
    nm.multiplyScalar(-size*.02/ar);/* um tico pra dentro: face bem na divisa não engorda a peça */
    var linhas=Math.max(1,Math.ceil(ar/L[m]/passo));
    for(var r=0;r<=linhas&&n<=MAXVOX;r++){var w=r/linhas,col=Math.max(1,Math.ceil(L[m]*(1-w)/passo));
      for(var s=0;s<=col;s++){var u=s/col*(1-w),k=1-w-u;marca(A.x*k+B.x*u+E.x*w+nm.x,A.y*k+B.y*u+E.y*w+nm.y,A.z*k+B.z*u+E.z*w+nm.z)}}
  }
  if(n>MAXVOX)return null;
  /* 2 = ar que se alcança por fora */
  var viz=[1,-1,X,-X,XY,-XY],fila=[0];c[0]=2;
  while(fila.length){var q=fila.pop(),x=q%X,y=Math.floor(q%XY/X),z=Math.floor(q/XY);
    [x<X-1,x>0,y<D[1]+1,y>0,z<D[2]+1,z>0].forEach(function(ok,k){if(ok&&!c[q+viz[k]]){c[q+viz[k]]=2;fila.push(q+viz[k])}})}
  var F=[[[1,0,0],[1,1,0],[1,1,1],[1,0,1]],[[0,0,1],[0,1,1],[0,1,0],[0,0,0]],[[0,1,1],[1,1,1],[1,1,0],[0,1,0]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[[1,0,0],[0,0,0],[0,1,0],[1,1,0]]],V=[];
  for(q=0;q<tot;q++){if(c[q]!==1)continue;var at=[q%X-1,Math.floor(q%XY/X)-1,Math.floor(q/XY)-1];
    F.forEach(function(f,k){if(c[q+viz[k]]===2)[0,1,2,0,2,3].forEach(function(j){for(var e=0;e<3;e++)V.push(O[e]+(at[e]+f[j][e])*size)})})}
  var out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(V,3));out.computeVertexNormals();out.userData.voxel=size;return out;
}
/* devolve o tamanho usado: cresce quando o pedido daria cubinho demais */
function voxelObject(o,v){
  var pedido=Math.max(.002,v===true?.04:num(v&&typeof v==='object'?v.tamanho:v,.04)),size=pedido;
  noObjeto(o,function(g,box,m){
    var mt=m.material;if(mt.emissiveMap||mt.map&&!m.userData.veste)return null;/* decalque e tela perderiam o desenho */
    var r=null;while(!r){var c=box.getCenter(new THREE.Vector3());['x','y','z'].forEach(function(a){c[a]-=Math.max(1,Math.round((box.max[a]-box.min[a])/size))*size/2});r=voxelGeo(g,size,c);if(!r)size*=1.2}
    return r;
  });
  o.traverse(function(m){if(m.isMesh)revestir(m)});
  return size>pedido*1.001?size:0;
}
/* Malha trocada por baixo da textura: refaz o encaixe com a mesma escala e semente */
function revestir(m){
  var v=m.userData.veste;if(!v||m.geometry.attributes.uv)return;
  if(v[0]==='cor')tintMesh(m,v[1],v[2]);else encaixar(m,v[1],v[2],'plano',v[4]);
}
/* ---------- humano: corpo pronto (malha CC0 do MakeHuman, em humano.js), com formas, pose e dedos ---------- */
/* Os dados são pesados e só carregam pra quem usa: o servidor passa em criar(), a página chama usarHumano quando o arquivo chega. */
var HUM=op&&op.humano||null,humCache={},humKeys=[];
function usarHumano(D){HUM=D}
function precisaHumano(spec){return (function w(l){return (Array.isArray(l)?l:[]).some(function(p){return !!p&&typeof p==='object'&&(p.tipo==='humano'||w(p.partes))})})(spec&&spec.partes)}
function lerHumano(){
  if(HUM.lido)return HUM.lido;/* fica no próprio dado: o servidor cria um motor por pedido e não relê */
  var B=INF(fromB64(HUM.dados),HUM.bytes),n=B[0]|B[1]<<8|B[2]<<16|B[3]<<24,j=JSON.parse(new TextDecoder().decode(B.subarray(4,4+n))),o=4+n;
  function i16(c,dif){var r=new Int32Array(c),a=0;for(var i=0;i<c;i++){var v=B[o+i]|B[o+c+i]<<8;if(v>32767)v-=65536;r[i]=dif?(a=a+v):v}o+=c*2;return r}
  function ind(c){var r=i16(c,true);for(var i=0;i<c;i++)r[i]&=65535;return r}
  var nv=j.nv,V=new Float32Array(nv*3),k,i,R={nv:nv,extra:j.extra,faces:{},formas:{},ossos:j.ossos.map(function(q){return {n:q[0].replace(/\.L$/,'_e').replace(/\.R$/,'_d'),pai:q[1],h:j.extra[q[0]+'<'],t:j.extra[q[0]+'>']}}),pesos:[],no:{}};
  for(k=0;k<3;k++){var X=i16(nv,true);for(i=0;i<nv;i++)V[i*3+k]=X[i]/j.esc}
  R.V=V;Object.keys(j.faces).forEach(function(f){R.faces[f]=ind(j.faces[f])});
  Object.keys(j.formas).forEach(function(f){var c=j.formas[f];R.formas[f]=c?{i:ind(c),x:[i16(c,true),i16(c,true),i16(c,true)]}:{i:[],x:[[],[],[]]}});R.esf=j.esf;
  j.pesos.forEach(function(c){if(!c){R.pesos.push({i:[],w:[]});return}var I=ind(c);R.pesos.push({i:I,w:B.subarray(o,o+c)});o+=c});
  R.ossos.forEach(function(b,i){R.no[b.n]=i});return HUM.lido=R;
}
var HUM_FORMAS='olhos olhos_altura olhos_canto nariz_largura nariz_altura nariz_fundo nariz_ponta boca labio_cima labio_baixo boca_canto queixo_largura queixo_altura maxilar bochecha orelha sobrancelha ombros cintura pescoco maos pes'.split(' '),
  /* o rosto anime é outra malha e tem as suas, feitas em rostoAnime; as do corpo valem nos dois */
  ANIME_FORMAS='rosto_largura queixo_largura queixo_altura maxilar bochecha orelha orelha_altura olhos olhos_altura olhos_canto olhos_distancia iris cilio sobrancelha sobrancelha_altura sobrancelha_grossa'.split(' '),HUM_CORPO='ombros cintura pescoco maos pes'.split(' '),
  /* graus de cada junta, do indicador ao mínimo, e o polegar por último */
  HUM_DEDOS={aberta:[[2,3,2],[0,2,2],[0,3,2],[2,4,3],[0,0,0]],relaxada:[[12,18,10],[17,22,12],[21,25,14],[25,27,16],[8,10,8]],segurando:[[50,64,40],[52,66,42],[54,68,42],[56,68,42],[35,15,45]],punho:[[68,88,52],[72,90,54],[74,90,54],[74,88,52],[36,34,44]],varinha:[[8,12,8],[48,66,40],[60,80,52],[70,84,56],[33,4,4]],apontando:[[2,4,2],[70,88,52],[74,90,54],[74,88,52],[34,34,44]]},
  HUM_POSES={
    parado:function(){return {}},
    a:function(){return {_be:[[.78,-.62,0],[.78,-.62,.06]],_bd:[[-.78,-.62,0],[-.78,-.62,.06]],dedos_e:'aberta',dedos_d:'aberta'}},
    t:function(){return {_be:[[1,0,0],[1,0,.03]],_bd:[[-1,0,0],[-1,0,.03]],dedos_e:'aberta',dedos_d:'aberta',palma_e:[0,-1,0],palma_d:[0,-1,0]}},
    andando:function(a){return {pe_e:[.055*a,0,.15*a],pe_d:[-.055*a,.05*a,-.17*a],_ponta_d:42,tronco:[4,-6,0],_be:[[.12,-1,-.38],[.06,-1,.02]],_bd:[[-.12,-1,.3],[-.02,-.8,.62]]}},
    sentado:function(a){return {quadril:[0,-.245*a,0],pe_e:[.09*a,0,.235*a],pe_d:[-.09*a,0,.235*a],mao_e:[.1*a,.31*a,.2*a],mao_d:[-.1*a,.31*a,.2*a],palma_e:[0,-1,0],palma_d:[0,-1,0]}},
    guarda:function(a){return {quadril:[0,-.045*a,0],pe_e:[.1*a,0,.13*a],pe_d:[-.12*a,0,-.12*a],tronco:[10,-22,0],cabeca:[-6,18,0],mao_e:[.07*a,.76*a,.24*a],mao_d:[-.06*a,.72*a,.13*a],dedos_e:'punho',dedos_d:'punho',palma_e:[-1,0,-.2],palma_d:[1,0,-.2]}}
  };
function humano(p,mk,idx,warns){
  if(!HUM){warns.push('O corpo humano ainda não carregou: o modelo aparece sem ele.');return new THREE.Group()}
  var quem='"'+(p.nome||'humano')+'"',H=lerHumano(),so={};['altura','idade','sexo','etnia','musculo','peso','ideal','cabeca','formas','pose','rosto','roupas','expressao','corado','busto','olhar'].forEach(function(k){if(p[k]!=null)so[k]=p[k]});
  var chave=JSON.stringify(so),c=humCache[chave];
  if(!c){c=humCache[chave]=montaHumano(H,so,quem);humKeys.push(chave);if(humKeys.length>6)delete humCache[humKeys.shift()]}
  c.avisos.forEach(function(a){warns.push(a)});
  var g=new THREE.Group(),bota=function(m,mat){var q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(m.p,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(m.n,3));q.setIndex(new THREE.BufferAttribute(new Uint32Array(m.i),1));var o=new THREE.Mesh(q,getMat(mat));o.name=m.nome;g.add(o);return o};
  bota(c.corpo,mk);bota(c.base,matKey(p.roupa_base!=null?p.roupa_base:{cor:'#33373e',rugosidade:.95,lado_duplo:true},idx+'b',warns));
  c.roupas.forEach(function(r){var d=[].concat(p.roupas)[r.k].material;bota(r,matKey(d==null?{cor:'#4a5560',rugosidade:.92,lado_duplo:true}:typeof d==='object'?Object.assign({lado_duplo:true},d):d,idx+'r'+r.k,warns))});
  if(c.anime){var sb=matKey({cor:p.sobrancelha||'#4a2c1e',rugosidade:.8},idx+'s',warns),bra=matKey({cor:'#efe8e1',rugosidade:.3},idx+'o',warns),ic=parseHex(p.olhos||'#9e6034');
    c.anime.forEach(function(m){var o=bota(m,m.mat==='sobr'?sb:m.mat==='branco'?bra:m.mat==='traco'?matKey({cor:'#1a0f0d',rugosidade:.7},idx+'t',warns):mk);if(m.uv)o.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(m.uv,2));if(m.tinta)o.geometry.setAttribute('tinta',new THREE.Float32BufferAttribute(m.tinta,3));if(m.uv)o.material=matRosto(m.mat,m.mat==='iris'?(ic?ic.hex:'#9e6034'):null)})}
  if(c.rosto){var pel=matKey({cor:p.sobrancelha||'#3a2519',rugosidade:.8},idx+'s',warns),ir=matKey({cor:p.olhos||'#6b4226',rugosidade:.1},idx+'i',warns),br=matKey({cor:'#e9e2da',rugosidade:.12},idx+'o',warns),pu=matKey({cor:'#0b0706',rugosidade:.06},idx+'u',warns);
    c.rosto.forEach(function(m){bota(m,m.nome.indexOf('iris')===0?ir:m.nome.indexOf('pupila')===0?pu:m.nome.indexOf('olho')===0?br:pel)})}
  if(p.cabelo)cabelo(p.cabelo,c.cab,quem,warns).forEach(function(m,k){var o=bota(m,m.nome==='cranio'?mk:matKey(m.mat==null?{cor:'#2b1d16',rugosidade:.55}:m.mat,idx+'c'+k,warns));if(m.tinta.length)o.geometry.setAttribute('tinta',new THREE.Float32BufferAttribute(m.tinta,3))});
  /* pele: ponta de dedo, joelho, nariz e bochecha mais corados que o resto */
  var co=clamp01(num(p.corado,.5));if(co>0){var q=new THREE.Color(PAL[mk]||'#d6946f'),hx=function(r,v,a){return '#'+new THREE.Color(clamp01(q.r*r),clamp01(q.g*v),clamp01(q.b*a)).getHexString()},cr=hx(.93,.66,.62),la=hx(.82,.52,.5);
    g.userData.cora=c.cora.map(function(e){return {p:e[0],r:[e[1],e[1]*(e[4]||1),e[1]],c:e[3]?la:cr,f:clamp01(e[2]*co*2),b:1}})}
  g.userData.pontos=c.pontos;g.userData.cab=c.cab;return g;
}
/* ---- folhas de triângulos com atributos: dividir (Loop), cortar por função, vizinhos e normais. Usadas pela roupa ---- */
function dividir(at,I){
  var n=at.length,c=at[0].length,E={},viz=at.map(function(){return []}),bor=at.map(function(){return []}),i,k,q;
  for(i=0;i<I.length;i+=3)for(k=0;k<3;k++){var a=I[i+k],b=I[i+(k+1)%3],o=I[i+(k+2)%3],h=a<b?a*1e6+b:b*1e6+a,e=E[h];if(e)e.o.push(o);else{E[h]={a:a,b:b,o:[o]};viz[a].push(b);viz[b].push(a)}}
  var ks=Object.keys(E);ks.forEach(function(h){var e=E[h];if(e.o.length===1){bor[e.a].push(e.b);bor[e.b].push(e.a)}});
  var R=at.map(function(v,i){var r=new Array(c),l=bor[i];if(l.length>1){for(q=0;q<c;q++)r[q]=v[q]*.75+(at[l[0]][q]+at[l[1]][q])*.125;return r}l=viz[i];var m=l.length;if(!m)return v;var be=m===3?3/16:3/(8*m);for(q=0;q<c;q++){var s=0;for(var j=0;j<m;j++)s+=at[l[j]][q];r[q]=v[q]*(1-m*be)+s*be}return r});
  ks.forEach(function(h){var e=E[h],r=new Array(c),A=at[e.a],B=at[e.b];e.i=R.length;for(q=0;q<c;q++)r[q]=e.o.length>1?.375*(A[q]+B[q])+.125*(at[e.o[0]][q]+at[e.o[1]][q]):(A[q]+B[q])/2;R.push(r)});
  var J=[],m=function(a,b){return E[a<b?a*1e6+b:b*1e6+a].i};for(i=0;i<I.length;i+=3){var x=I[i],y=I[i+1],z=I[i+2],p=m(x,y),s=m(y,z),t=m(z,x);J.push(x,p,t,p,y,s,t,s,z,p,s,t)}
  return [R,J];
}
function cortarFolha(at,I,h){
  var H=at.map(h),ja={},J=[],R=at.slice(),meio=function(a,b){var k=a<b?a*1e6+b:b*1e6+a;if(ja[k]!=null)return ja[k];var u=H[a]/(H[a]-H[b]);R.push(at[a].map(function(v,q){return v+(at[b][q]-v)*u}));return ja[k]=R.length-1};
  for(var i=0;i<I.length;i+=3){var o=[];for(var k=0;k<3;k++){var a=I[i+k],b=I[i+(k+1)%3];if(H[a]<=0)o.push(a);if((H[a]<=0)!==(H[b]<=0))o.push(meio(a,b))}for(k=1;k+1<o.length;k++)J.push(o[0],o[k],o[k+1])}
  return [R,J];
}
/* solda ponto repetido, tira triângulo sem área e joga fora o que ninguém usa */
function enxugar(at,I){var m={},de=[],R=[],J=[],p=function(o){if(de[o]!=null)return de[o];var v=at[o],k=Math.round(v[0]*1e5)+','+Math.round(v[1]*1e5)+','+Math.round(v[2]*1e5);if(m[k]==null){m[k]=R.length;R.push(v)}return de[o]=m[k]};for(var i=0;i<I.length;i+=3){var a=p(I[i]),b=p(I[i+1]),c=p(I[i+2]);if(a!==b&&b!==c&&a!==c)J.push(a,b,c)}return [R,J]}
/* fica com o que está acima da altura y e tampa cada furo que o corte abriu */
function cortaReto(m,y){
  var at=[],i;for(i=0;i<m.p.length;i+=3)at.push([m.p[i],m.p[i+1],m.p[i+2],m.n[i],m.n[i+1],m.n[i+2]]);
  var c=cortarFolha(at,Array.prototype.slice.call(m.i),function(v){return y-v[1]}),V=c[0],I=c[1],de={},P=[],N=[],J=[],pega=function(o){if(de[o]==null){de[o]=P.length/3;var v=V[o];P.push(v[0],v[1],v[2]);N.push(v[3],v[4],v[5])}return de[o]};
  for(i=0;i<I.length;i+=3)if(I[i]!==I[i+1]&&I[i+1]!==I[i+2]&&I[i]!==I[i+2])J.push(pega(I[i]),pega(I[i+1]),pega(I[i+2]));
  var prox={},usado={};vizinhos(P.length/3,J).ar.forEach(function(a){if(Math.abs(P[a[0]*3+1]-y)<1e-5&&Math.abs(P[a[1]*3+1]-y)<1e-5)prox[a[1]]=a[0]});
  Object.keys(prox).forEach(function(k){
    var l=[],o=+k;while(prox[o]!=null&&!usado[o]){usado[o]=1;l.push(o);o=prox[o]}if(l.length<3||o!==+k)return;
    var b=P.length/3;l.forEach(function(q){P.push(P[q*3],y,P[q*3+2]);N.push(0,-1,0)});
    THREE.ShapeUtils.triangulateShape(l.map(function(q){return new THREE.Vector2(P[q*3],P[q*3+2])}),[]).forEach(function(t){var a=t.map(function(q){return b+q}),A=a.map(function(q){return [P[q*3],P[q*3+2]]}),ar=(A[1][0]-A[0][0])*(A[2][1]-A[0][1])-(A[2][0]-A[0][0])*(A[1][1]-A[0][1]);if(ar>0)J.push(a[0],a[1],a[2]);else J.push(a[0],a[2],a[1])});
  });
  m.p=new Float32Array(P);m.n=new Float32Array(N);m.i=J;
}
function normais(P,I){var N=new Float32Array(P.length);for(var i=0;i<I.length;i+=3){var a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;[a,b,c].forEach(function(o){N[o]+=nx;N[o+1]+=ny;N[o+2]+=nz})}for(i=0;i<N.length;i+=3){var l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}return N}
/* l = vizinhos de cada ponto, b = está na borda, ar = arestas da borda no sentido da face */
function vizinhos(n,I){var l=[],b=new Uint8Array(n),E={},ar=[];for(var i=0;i<n;i++)l.push([]);for(i=0;i<I.length;i+=3)for(var k=0;k<3;k++){var x=I[i+k],y=I[i+(k+1)%3],h=x<y?x*1e6+y:y*1e6+x;if(E[h])E[h].n++;else{E[h]={a:x,b:y,n:1};l[x].push(y);l[y].push(x)}}Object.keys(E).forEach(function(h){var e=E[h];if(e.n===1){ar.push([e.a,e.b]);b[e.a]=b[e.b]=1}});return {l:l,b:b,ar:ar}}
/* ---- rosto anime (malha CC0 do VRoid, em rosto.js): alisado, esculpido e pintado aqui. Unidades próprias: queixo na origem, frente em +Z ---- */
var EXPR={bravo:{BRW_Angry:1.3,EYE_Angry:.8,MTH_Down:.5},feliz:{BRW_Joy:1,EYE_Joy:.3,MTH_Fun:.9},rindo:{BRW_Joy:1,EYE_Joy:1,MTH_Joy:1},sorriso:{MTH_Joy:1},triste:{BRW_Sorrow:1.1,EYE_Sorrow:.9,MTH_Sorrow:.6},surpreso:{BRW_Surprised:1,EYE_Surprised:1,MTH_O:.5},olhos_fechados:{EYE_Close:1},piscadela:{EYE_Close_L:1},boca_a:{MTH_A:1},boca_i:{MTH_I:1},boca_u:{MTH_U:1},boca_e:{MTH_E:1},boca_o:{MTH_O:1}};
function lerRosto(){
  var D=HUM&&HUM.rosto;if(!D)return null;if(D.lido)return D.lido;
  var B=INF(fromB64(D.dados),D.bytes),n=B[0]|B[1]<<8|B[2]<<16|B[3]<<24,j=JSON.parse(new TextDecoder().decode(B.subarray(4,4+n))),o=4+n,R={p:{},img:{},alvos:{}};
  function dif(c){var r=new Int32Array(c),a=0;for(var i=0;i<c;i++){var v=B[o+i]|B[o+c+i]<<8;if(v>32767)v-=65536;a=(a+v)<<16>>16;r[i]=a}o+=c*2;return r}
  j.alvos.forEach(function(a,i){R.alvos[a]=i});
  Object.keys(j.partes).forEach(function(k){var q=j.partes[k],X=[dif(q.n),dif(q.n),dif(q.n)],U=q.uv?[dif(q.n),dif(q.n)]:null,V=[],i;for(i=0;i<q.n;i++)V.push([X[0][i]/j.esc,X[1][i]/j.esc,X[2][i]/j.esc].concat(U?[U[0][i]/2e4,U[1][i]/2e4]:[]));
    R.p[k]={v:V,i:Array.prototype.slice.call(dif(q.t)),al:q.al.map(function(c){return c?{i:dif(c),x:[dif(c),dif(c),dif(c)]}:null}),esc:j.esc}});
  Object.keys(j.img).forEach(function(k){R.img[k]=B.slice(o,o+j.img[k]);o+=j.img[k]});
  return D.lido=R;
}
/* íris pintada: escura em cima, clara embaixo, com pupila e brilho do lado da luz */
function irisTex(cor){
  var W=512,H=256,px=new Uint8Array(W*H*4),c=new THREE.Color(cor),A=[c.r*255,c.g*255,c.b*255],mi=function(a,b,k){return a.map(function(v,i){return v+(b[i]-v)*k})},esc=function(k){return A.map(function(v){return Math.min(255,v*k)})};
  [.248,.752].forEach(function(cu){for(var y=0;y<H;y++)for(var x=Math.floor((cu-.16)*W);x<(cu+.16)*W;x++){var S=[0,0,0],n=0;for(var q=0;q<4;q++){
    var dx=((x+(q&1?.75:.25))/W-cu)/.122,dy=(.492-(y+(q>1?.75:.25))/H)/.262,d=Math.hypot(dx,dy);if(d>=1)continue;
    var k=mi(esc(.16),A,clamp01((.42-dy)*.8));k=mi(k,esc(1.28),clamp01(-dy*.9)*(Math.sin(Math.atan2(dy,dx)*26)*.5+.5)*.35);if(d<.46)k=mi([7,4,4],k,clamp01((d-.4)/.06));if(d>.86)k=mi(k,[16,8,7],clamp01((d-.86)/.08));k=mi([10,6,6],k,clamp01((.98-dy)*1.5));
    if(Math.hypot((dx+.3)/.27,(dy-.36)/.25)<1)k=[255,255,255];if(Math.hypot((dx-.3)/.12,(dy+.42)/.11)<1)k=[238,205,176];n++;for(var z=0;z<3;z++)S[z]+=k[z]}
    var o=(y*W+x)*4;if(n){for(z=0;z<3;z++)px[o+z]=S[z]/n;px[o+3]=255*n/4}else{px[o]=20;px[o+1]=10;px[o+2]=8}}});
  return recorteTex(px,W,H);
}
function recorteTex(px,W,H){var t=texDados(px,W,H,true);t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.anisotropy=8;return t}
function matRosto(k,cor){var id='anime_'+k+(cor?'_'+cor.replace('#',''):'');if(MATS[id])return MATS[id];var F=lerRosto(),t;if(k==='iris')t=irisTex(cor);else{var im=readPng(F.img[k],512);t=recorteTex(im.rgba,im.w,im.h)}
  var m=MATS[id]=new THREE.MeshStandardMaterial({map:t,color:k==='linha'||k==='cilio'?lin('#2a1512'):0xffffff,roughness:k==='iris'?.12:.7,metalness:0,side:THREE.DoubleSide,alphaTest:k==='boca'?0:.4});m.name=id;return m}
/* devolve [{nome,p,n,i,uv?,tinta?,mat}] já no lugar. põe(v) leva um ponto do rosto pra peça, gira(v) leva só a direção */
function rostoAnime(p,poe,gira,avisos,quem){
  var F=lerRosto(),w={},ex=p.expressao,R=[],BY=.0363,G3=function(a,b,c){return new THREE.Vector3(a,b,c)};
  if(typeof ex==='string'){var e0={};e0[ex]=1;ex=e0}
  Object.keys(ex&&typeof ex==='object'?ex:{}).forEach(function(k){if(k==='neutra')return;var m=EXPR[k];if(!m){avisos.push(quem+': a expressão "'+k+'" não existe; tem neutra, '+Object.keys(EXPR).join(', ')+'.');return}var f=Math.max(0,Math.min(1.3,num(ex[k],1)));Object.keys(m).forEach(function(a){w[a]=(w[a]||0)+m[a]*f})});
  var K={},OLHO=[.0455,.104];ANIME_FORMAS.forEach(function(n){K[n]=Math.max(-1.5,Math.min(1.5,num(p.formas&&p.formas[n],0)))});
  var OS=[1+.28*K.olhos,Math.max(.3,1+.28*K.olhos+.9*K.olhos_altura)],VE=[0,1,2].map(function(i){return Array.isArray(p.olhar)?p.olhar[i]:0}).map(function(v){return Math.max(-1,Math.min(1,num(v,0)))}),IR=Math.max(.2,1+.55*K.iris);/* quanto o olho e a íris crescem */
  function morfa(q){var V=q.v.map(function(v){return v.slice(0,3).concat(v)});/* 0-2 com expressão, 3-5 neutro (onde se mede), 6-7 uv */Object.keys(w).forEach(function(a){var d=q.al[F.alvos[a]];if(d)for(var i=0;i<d.i.length;i++)for(var k=0;k<3;k++)V[d.i[i]][k]+=d.x[k][i]/q.esc*w[a]});return V}
  /* escultura: ponta e asa do nariz, volume do lábio e queixo menos pontudo que o original */
  function esculpe(v){var x=v[0],y=v[1],z=v[2],X=v[3],Y=v[4],Z=v[5],ax=Math.abs(X),b=function(cx,cy,rx,ry,k,zm){var d=Math.pow((ax-cx)/rx,2)+Math.pow((Y-cy)/ry,2);if(d<1&&Z>zm)z+=k*(1-d)*(1-d)};
    var d=Math.pow(X/.0085,2)+Math.pow((Y-.0715)/.0095,2)+Math.pow((Z-.12)/.05,2);if(d<1)z+=.0042*(1-d)*(1-d);b(.0062,.0685,.006,.006,.0022,.09);b(0,BY-.0045,.0175,.0052,.0026,.07);b(0,BY+.0026,.021,.0032,.0012,.07);
    var f=Math.max(0,1-Y/.06);x*=1+(.34+.75*K.queixo_largura)*f*f;y+=.0035*f*f;return molda(x,y,z,X,Y,Z)}
  /* formas pedidas: tudo que está na região anda junto (pele, olho, íris, linha), então nada descola */
  function molda(x,y,z,X,Y,Z){
    var s=X<0?-1:1,ax=Math.abs(X),sino=function(c,l){var d=(Y-c)/l;return Math.exp(-d*d)},f=Math.max(0,1-Y/.055);
    x*=1+.2*K.maxilar*sino(.04,.034)+.1*K.bochecha*sino(.072,.03)+.15*K.rosto_largura*(ax>.09?.09/ax:1);y-=.016*K.queixo_altura*f*f*(3-2*f);
    if(ax>.088&&Z<.045){var o=clamp01((ax-.088)/.022);x+=s*.012*K.orelha*o;y+=((Y-.1)*.3*K.orelha+.026*K.orelha_altura)*o}
    /* olho: dentro dele estica por igual; dali pra fora o empurrão some até o nariz, a boca e a testa, sem dobrar a pele */
    if(Z>.04){
      var some=function(d,a,b){d=clamp01((d-a)/(b-a));return 1-d*d*(3-2*d)},dx=ax-OLHO[0],dy=Y-OLHO[1],wx=some(Math.abs(dx),.024,dx<0?.0455:.058),wy=some(Math.abs(dy),.0135,dy<0?.058:.1),w=wx*wy,lim=function(v,m){return Math.max(-m,Math.min(m,v))};
      y+=(lim(y-OLHO[1],.0135)*(OS[1]-1)+.45*K.olhos_canto*lim(dx,.024))*w;x+=s*(lim(Math.abs(x)-OLHO[0],.024)*(OS[0]-1)+.014*K.olhos_distancia)*w;
    }
    return [x,y,z]}
  function malha(nome,q,vezes,ex){var m=[morfa(q),q.i];for(var i=0;i<vezes;i++)m=dividir(m[0],m[1]);var n=m[0].length,L=new Float32Array(n*3),P=new Float32Array(n*3);for(i=0;i<n;i++){var a=esculpe(m[0][i]);L.set(a,i*3);P.set(poe(a),i*3)}
    var r={nome:nome,p:P,n:normais(P,m[1]),i:m[1]};if(ex.uv){r.uv=new Float32Array(n*2);for(i=0;i<n;i++){r.uv[i*2]=m[0][i][6];r.uv[i*2+1]=m[0][i][7]}}if(ex.tinta){r.tinta=new Float32Array(n*3);for(i=0;i<n;i++)r.tinta.set(ex.tinta(m[0][i]),i*3)}r.mat=ex.mat;r.p0=L;r.local=m[0];R.push(r);return r}
  /* pele pintada, como múltiplo da cor dela: bochecha, nariz, lábio e pálpebra */
  var ref=lin('#d6946f'),mul=function(h){var c=lin(h);return [c.r/ref.r,c.g/ref.g,c.b/ref.b]},TI=[[.047,.066,.03,.02,'#c4583f',.5],[0,.0715,.013,.011,'#c4583f',.5],[.0062,.0665,.0045,.003,'#7d3a2b',.6],[.036,.121,.03,.013,'#a85a42',.55],[.034,.09,.026,.007,'#b0604a',.4],[0,BY+.0022,.0205,.0026,'#b4574a',.6],[0,BY-.0042,.0165,.0046,'#c06656',.6],[0,BY-.0125,.013,.003,'#a85a42',.3],[0,.2,.09,.05,'#9a5038',.55]].map(function(t){return t.slice(0,4).concat([mul(t[4]),t[5]])}),ore=mul('#bd5a45'),co=clamp01(num(p.corado,.5))*2;
  malha('rosto',F.p.pele,2,{tinta:function(v){var c=[1,1,1],ax=Math.abs(v[3]),y=v[4],z=v[5];TI.forEach(function(t){var d=Math.pow((ax-t[0])/t[2],2)+Math.pow((y-t[1])/t[3],2);if(d<1&&z>.05){var k=t[5]*Math.pow(1-d,1.4)*Math.min(1.3,co);for(var i=0;i<3;i++)c[i]+=(t[4][i]-c[i])*k}});if(z<.05&&ax>.085)for(var i=0;i<3;i++)c[i]+=(ore[i]-c[i])*.45*Math.min(1.3,co);return c}});
  malha('olho_branco',F.p.branco,1,{mat:'branco'});
  /* a íris continua redonda quando o olho estica, e muda de tamanho sozinha */
  var ir=malha('iris',F.p.iris,1,{uv:1,mat:'iris'}),LI=ir.local;[0,1].forEach(function(l){
    /* onde a íris está pintada no rosto: reta que liga a posição ao desenho */
    var cu=l?.752:.248,V=[],k;LI.forEach(function(v,i){if((v[6]<.5)===!l)V.push(i)});if(!V.length)return;
    var reta=function(a,b){var n=V.length,sa=0,sb=0,saa=0,sab=0;V.forEach(function(i){var x=LI[i][a],y=LI[i][b];sa+=x;sb+=y;saa+=x*x;sab+=x*y});var m=(n*sab-sa*sb)/(n*saa-sa*sa);return [m,(sb-m*sa)/n]},ru=reta(3,6),rv=reta(4,7),cx=(cu-ru[1])/ru[0],cy=(.492-rv[1])/rv[0],lado=cx<0?-1:1,k=clamp01((1-IR)*1.6);
    /* menor, ela desce pro meio do olho; "olhar" leva pro lado, pra cima e pra junto do nariz */
    var tx=cx+(lado*OLHO[0]-cx)*k+(VE[0]-lado*VE[2])*.013,ty=cy+(OLHO[1]-cy)*k+VE[1]*.0075;
    V.forEach(function(i){ir.uv[i*2]=cu+Math.max(-.24,Math.min(.24,(LI[i][6]-cu-(tx-cx)*ru[0])*OS[0]/IR));ir.uv[i*2+1]=.492+(LI[i][7]-.492-(ty-cy)*rv[0])*OS[1]/IR})});
  if(K.cilio>-.5){malha('contorno_olho',F.p.linha,1,{uv:1,mat:'linha'});malha('cilio',F.p.cilio,0,{uv:1,mat:'cilio'})}else palpebra();malha('boca_dentro',F.p.boca,1,{uv:1,mat:'boca'});
  /* sem cílio: um traço na beirada do olho, grosso em cima e fino embaixo, tirado do furo que a pele tem ali */
  function palpebra(){
    var q=R[0],V=vizinhos(q.p.length/3,q.i),L=q.local;
    [1,-1].forEach(function(s){
      var B=[];V.b.forEach(function(b,i){if(b&&L[i][3]*s>0&&L[i][5]>.07&&Math.hypot((Math.abs(L[i][3])-OLHO[0])/.04,(L[i][4]-OLHO[1])/.03)<1)B.push([q.p0[i*3],q.p0[i*3+1],q.p0[i*3+2]])});if(B.length<8)return;
      var c=[0,1].map(function(k){return B.reduce(function(a,v){return a+v[k]},0)/B.length}),hx=Math.max.apply(null,B.map(function(v){return Math.abs(v[0]-c[0])})),hy=Math.max.apply(null,B.map(function(v){return Math.abs(v[1]-c[1])})),
        an=function(v){return Math.atan2((v[1]-c[1])/hy,(v[0]-c[0])/hx*s)};B.sort(function(a,b){return an(a)-an(b)});B.forEach(function(v){var q=clamp01((v[0]-c[0])/hx*s);v[0]=c[0]+(v[0]-c[0])*(1-.2*q*q)});
      var cv=new THREE.CatmullRomCurve3(B.map(function(v){return G3(v[0],v[1],v[2])}),true),N=64,m=8,P=[],nn=[],I=[];
      for(var i=0;i<N;i++){var o=cv.getPointAt(i/N),d=cv.getTangentAt(i/N),g=an([o.x,o.y]),cima=clamp01(Math.sin(g)*1.6+.25),fora=clamp01(Math.cos(g)),r=.0006+.0021*cima*(.75+.45*fora),la=G3(-d.y,d.x,0).normalize();
        for(var k=0;k<m;k++){var h=k/m*2*Math.PI,cs=Math.cos(h),sn=Math.sin(h),v=poe([o.x+la.x*cs*r,o.y+la.y*cs*r,o.z+sn*r*.6+.0006]),no=gira(la.clone().multiplyScalar(cs).add(G3(0,0,sn)).normalize());P.push(v[0],v[1],v[2]);nn.push(no.x,no.y,no.z);var A=i*m+k,C=i*m+(k+1)%m,D=(i+1)%N*m;I.push(A,D+k,C,C,D+k,D+(k+1)%m)}}
      R.push({nome:'palpebra_'+(s>0?'e':'d'),p:new Float32Array(P),n:new Float32Array(nn),i:I,mat:'traco'})});
  }
  /* sobrancelha: tubo achatado na parábola que melhor segue a do modelo */
  var B=morfa(F.p.sobr).map(esculpe);[1,-1].forEach(function(s){
    var q=B.filter(function(v){return v[0]*s>.004}),a=9,b=0;q.forEach(function(v){a=Math.min(a,Math.abs(v[0]));b=Math.max(b,Math.abs(v[0]))});
    var aj=function(k){var S=[0,0,0,0,0],t=[0,0,0];q.forEach(function(v){var x=(Math.abs(v[0])-a)/(b-a);for(var i=0;i<5;i++)S[i]+=Math.pow(x,i);for(i=0;i<3;i++)t[i]+=v[k]*Math.pow(x,i)});var A=new THREE.Matrix3().set(S[0],S[1],S[2],S[1],S[2],S[3],S[2],S[3],S[4]).invert().elements,c=[0,1,2].map(function(r){return A[r]*t[0]+A[3+r]*t[1]+A[6+r]*t[2]});return function(x){return c[0]+c[1]*x+c[2]*x*x}},fy=aj(1),fz=aj(2),pts=[];
    for(var i=0;i<7;i++){var x=i/6;pts.push(G3(s*(a+(b-a)*(.02+x*1.02)),fy(x)+.002+.006*(x-.5)+.014*K.sobrancelha*(x-.35)+.016*K.sobrancelha_altura,fz(x)))}
    var cv=new THREE.CatmullRomCurve3(pts),N=28,m=10,P=[],nn=[],I=[];for(i=0;i<=N;i++){var u=i/N,c=cv.getPoint(u),d=cv.getTangent(u),R0=.0036*Math.pow(Math.sin(Math.PI*Math.min(1,u*.8+.09)),.62)*(1-.45*u)*(u>.8?1-(u-.8)*4.6:1)*(1+1.5*Math.max(-.6,K.sobrancelha_grossa))+.00015,la=G3(-d.y,d.x,0).normalize();
      for(var k=0;k<m;k++){var g=k/m*2*Math.PI,cs=Math.cos(g),sn=Math.sin(g),v=poe([c.x+la.x*cs*R0,c.y+la.y*cs*R0,c.z+sn*R0*.42-.0009]),no=gira(la.clone().multiplyScalar(cs).add(G3(0,0,sn*1.6)).normalize());P.push(v[0],v[1],v[2]);nn.push(no.x,no.y,no.z);if(i<N){var A=i*m+k,C=i*m+(k+1)%m;I.push(A,C,A+m,C,C+m,A+m)}}}
    R.push({nome:'sobrancelha_'+(s>0?'e':'d'),p:new Float32Array(P),n:new Float32Array(nn),i:I,mat:'sobr'})});
  R.forEach(function(r){delete r.p0;delete r.local});return R;
}
function montaHumano(H,p,quem){
  var avisos=[],V3=THREE.Vector3,Q=THREE.Quaternion,N=H.nv,V=new Float32Array(H.V),i,k,v3=function(a){return new V3(a[0],a[1],a[2])};
  function forma(n,w){var f=H.formas[n];if(!f||!w)return;w/=H.esf;for(var i=0;i<f.i.length;i++){var o=f.i[i]*3;V[o]+=f.x[0][i]*w;V[o+1]+=f.x[1][i]*w;V[o+2]+=f.x[2][i]*w}}
  /* ---- formas ---- */
  var id=Math.max(10,Math.min(80,num(p.idade,25))),fem=p.sexo==='feminino'||p.sexo==='f'?1:p.sexo==='masculino'||p.sexo==='m'||p.sexo==null?0:clamp01(num(p.sexo,0)),mu=clamp01(num(p.musculo,.5))*2-1,pe=clamp01(num(p.peso,.5))*2-1,ideal=clamp01(num(p.ideal,.6)),
    idades=[['c',id<25?(25-id)/13:0],['y',0],['o',id>25?(id-25)/65:0]],et={b:1/3,n:1/3,a:1/3},E=p.etnia;
  if(typeof p.sexo==='string'&&!/^(m|f|masculino|feminino)$/.test(p.sexo))avisos.push(quem+': "sexo" é "masculino", "feminino" ou de 0 a 1.');
  idades[0][1]=Math.min(1,idades[0][1]);idades[1][1]=1-idades[0][1]-idades[2][1];
  if(typeof E==='string'){var e0={branca:'b',negra:'n',asiatica:'a'}[slug(E)];if(e0){et={b:0,n:0,a:0};et[e0]=1}else avisos.push(quem+': "etnia" é "branca", "negra", "asiatica" ou {"negra":0.5,"asiatica":0.5}.')}
  else if(E&&typeof E==='object'){var x={b:num(E.branca,0),n:num(E.negra,0),a:num(E.asiatica,0)},s0=x.b+x.n+x.a;if(s0>0)et={b:x.b/s0,n:x.n/s0,a:x.a/s0}}
  [['m',1-fem],['f',fem]].forEach(function(s){idades.forEach(function(d){
    var w=s[1]*d[1],z='_'+s[0]+'_'+d[0];if(!w)return;
    forma('c'+z,w);forma('a'+z,w*et.n);forma('o'+z,w*et.a);forma('i'+z,w*ideal);
    forma((mu>0?'m+':'m-')+z,w*Math.abs(mu));forma((pe>0?'p+':'p-')+z,w*Math.abs(pe));
  })});
  forma('v',Math.max(0,mu)*.45*(1-fem));
  if(p.formas&&typeof p.formas==='object')Object.keys(p.formas).forEach(function(n){var an=p.rosto==='anime'&&!!lerRosto(),tem=an?ANIME_FORMAS.concat(HUM_CORPO):HUM_FORMAS;
    if(tem.indexOf(n)<0){avisos.push(quem+': a forma "'+n+'" não existe'+(HUM_FORMAS.concat(ANIME_FORMAS).indexOf(n)>=0?' no rosto '+(an?'anime':'realista'):'')+'; tem '+tem.join(', ')+'.');return}if(an&&HUM_CORPO.indexOf(n)<0)return;var w=Math.max(-1.5,Math.min(1.5,num(p.formas[n],0)));forma(n+(w<0?'-':'+'),Math.abs(w))});
  /* ---- metros, pé no chão, altura pedida ---- */
  var nc=0,lo=1e9,hi=-1e9;H.faces.corpo.forEach(function(q){nc=Math.max(nc,q+1)});for(i=0;i<nc;i++){lo=Math.min(lo,V[i*3+1]);hi=Math.max(hi,V[i*3+1])}
  var A=p.altura!=null?Math.max(.3,Math.min(4,num(p.altura,1.7))):(hi-lo)/10,esc=A/(hi-lo),cab=Math.max(.6,Math.min(2,num(p.cabeca,1)));
  for(i=0;i<N;i++){V[i*3]*=esc;V[i*3+1]=(V[i*3+1]-lo)*esc;V[i*3+2]*=esc}
  var O=H.ossos,no=H.no,rh=O.map(function(b){return new V3(V[b.h*3],V[b.h*3+1],V[b.h*3+2])}),rt=O.map(function(b){return new V3(V[b.t*3],V[b.t*3+1],V[b.t*3+2])}),W=[],P=[];
  /* ---- pose ---- */
  var po=typeof p.pose==='string'?{base:p.pose}:p.pose&&typeof p.pose==='object'?p.pose:{},pb=HUM_POSES[po.base||'parado'];
  if(!pb){avisos.push(quem+': a pose "'+po.base+'" não existe; tem '+Object.keys(HUM_POSES).join(', ')+'.');pb=HUM_POSES.parado}
  var ps=Object.assign(pb(A),po),vet=function(k){var a=ps[k];return Array.isArray(a)&&a.length>2&&a.every(function(z){return isFinite(Number(z))})?v3(a.map(Number)):null},eixo=function(x,y,z,g){return new Q().setFromAxisAngle(new V3(x,y,z),g*Math.PI/180)},
    giro3=function(a,f){a=arr3(a,0);return eixo(0,1,0,a[1]*f).multiply(eixo(1,0,0,a[0]*f)).multiply(eixo(0,0,1,-a[2]*f))},entre=function(a,b){return new Q().setFromUnitVectors(a.clone().normalize(),b.clone().normalize())},dir=function(a,b){return rh[no[b]].clone().sub(rh[no[a]]).normalize()};
  /* mão no repouso: linha dos nós (mínimo -> indicador), sentido dos dedos e normal da palma; e onde fica o centro da pegada */
  var M={};['e','d'].forEach(function(l){
    var s=l==='e'?1:-1,u=no['wrist_'+l],de=dir('wrist_'+l,'finger3-1_'+l),at=dir('finger5-1_'+l,'finger2-1_'+l);at.addScaledVector(de,-at.dot(de)).normalize();
    var ze=de.clone().cross(at),pal=ze.y<0?1:-1,n=ze.clone().multiplyScalar(pal),tipo=ps['dedos_'+l]!=null?String(ps['dedos_'+l]):ps['eixo_'+l]?'segurando':'relaxada',G=HUM_DEDOS[tipo];
    if(!G){avisos.push(quem+': "dedos_'+l+'" é '+Object.keys(HUM_DEDOS).join(', ')+'.');G=HUM_DEDOS.relaxada}
    var ex=at.clone().multiplyScalar(Math.sign(de.clone().cross(n).dot(at))||1),t0=dir('finger1-1_'+l,'finger1-2_'+l),seg=tipo==='segurando',/* segurando, o dedão dobra atravessado, por cima do cabo; nos outros, na direção da palma */ep=t0.clone().cross(n.clone().multiplyScalar(seg?-.17:.8).addScaledVector(at,seg?-.98:-.6)).normalize(),vr=tipo==='varinha',D={},soma=new V3(),q=0,na=function(a,b,c){return de.clone().multiplyScalar(a).addScaledVector(at,b).addScaledVector(n,c)};
    if(vr)ep=rt[no['finger1-3_'+l]].clone().sub(rh[no['finger1-1_'+l]]).cross(na(.84,-.04,.53)).normalize();/* o dedão deita por cima do cabo */
    for(var f=1;f<=5;f++){var ac=0,pf=null,ant=null;for(var j=1;j<=3;j++){
      var b=no['finger'+f+'-'+j+'_'+l],g=G[f===1?4:f-2][j-1];ac+=g;var r=new Q().setFromAxisAngle(f===1?ep:ex,ac*Math.PI/180);D[b]=r;
      var h=j===1?rh[b].clone().sub(rh[u]):pf.clone().add(rh[b].clone().sub(rh[ant[0]]).applyQuaternion(ant[1]));pf=h;ant=[b,r];if(f>1){soma.add(h);q++;if(j===3){soma.add(h.clone().add(rt[b].clone().sub(rh[b]).applyQuaternion(r)));q++}}
    }}
    var fecha=tipo==='segurando'||tipo==='punho',pega=fecha?soma.divideScalar(q):rh[no['finger3-1_'+l]].clone().sub(rh[u]).multiplyScalar(.62).addScaledVector(n,.012*A);
    if(vr)pega=na(.0647*A,.0059*A,.0218*A);
    M[l]={s:s,de:de,at:at,pal:pal,D:D,pega:pega,fecha:fecha,cabo:vr?na(135,55,14).normalize():null};
  });
  /* dois ossos até um ponto, com o cotovelo ou joelho puxado pro lado de "dica" */
  function alcanca(a,alvo,L1,L2,dica){
    var d=alvo.clone().sub(a),l=d.length(),mx=(L1+L2)*.999,falta=l-mx;d.normalize();l=Math.max(Math.abs(L1-L2)*1.02+1e-4,Math.min(mx,l));
    var x=(L1*L1-L2*L2+l*l)/(2*l),h=Math.sqrt(Math.max(0,L1*L1-x*x)),q=dica.clone().addScaledVector(d,-dica.dot(d));if(q.length()<1e-4)q.set(0,0,1).addScaledVector(d,-d.z);q.normalize();
    return {meio:a.clone().addScaledVector(d,x).addScaledVector(q,h),fim:a.clone().addScaledVector(d,l),falta:falta};
  }
  var comp=function(a,b){return rh[no[a]].distanceTo(rh[no[b]])},alvoB={},alvoP={},tor=ps.tronco,cbç=ps.cabeca,desce=vet('quadril')||new V3(),mira={},pronto={};
  ['e','d'].forEach(function(l){
    var s=l==='e'?1:-1,tz=rh[no['foot_'+l]],v=vet('pe_'+l),ab=num(ps.abertura,0)/2;
    alvoP[l]={p:v?v.clone().add(new V3(0,tz.y,tz.z)):new V3(tz.x+s*ab,tz.y,tz.z),g:num(ps['giro_pe_'+l],10)*s,pt:num(ps['_ponta_'+l],0)};
    if(alvoP[l].pt){var bo=rh[no['toe1-1_'+l]].clone().sub(tz),R0=eixo(0,1,0,alvoP[l].g),lev=bo.clone().applyQuaternion(eixo(1,0,0,alvoP[l].pt));alvoP[l].p.y+=(bo.y-lev.y)-(v?v.y:0);alvoP[l].p.z+=bo.z-lev.z;alvoP[l].q=R0.multiply(eixo(1,0,0,alvoP[l].pt))}
    alvoB[l]=vet('mao_'+l);
  });
  /* se o pé não alcança, o quadril desce até alcançar */
  if(!ps.quadril)['e','d'].forEach(function(l){var c=rh[no['upperleg01_'+l]],q=alvoP[l].p,L=(comp('upperleg01_'+l,'lowerleg01_'+l)+comp('lowerleg01_'+l,'foot_'+l))*.998,h2=L*L-Math.pow(q.x-c.x,2)-Math.pow(q.z-c.z,2);if(h2<=0)avisos.push(quem+': o pé "pe_'+l+'" está longe demais.');else desce.y=Math.min(desce.y,q.y+Math.sqrt(h2)-c.y)});
  O.forEach(function(b,i){
    var pai=b.pai,w=pai<0?new Q():W[pai].clone(),n=b.n,base=n.slice(0,-2),l=n.slice(-1);
    P[i]=pai<0?rh[i].clone().add(desce):P[pai].clone().add(rh[i].clone().sub(rh[pai]).applyQuaternion(W[pai]));
    if(/^spine0/.test(n)&&tor)w.premultiply(giro3(tor,.2));
    if(/^neck0/.test(n)&&cbç)w.premultiply(giro3(cbç,.18));if(n==='head'&&cbç)w.premultiply(giro3(cbç,.46));
    if(base==='clavicle'){var al=alvoB[l]?alvoB[l].clone().sub(P[i]):ps['_b'+l]?v3(ps['_b'+l][0]):null;if(al)w.premultiply(eixo(0,0,1,(l==='e'?1:-1)*24*Math.max(0,al.y/al.length())))}
    if(base==='upperleg01'){
      var jo=vet('joelho_'+l)||new V3((l==='e'?1:-1)*.14,.05,1),r=alcanca(P[i],alvoP[l].p,comp('upperleg01_'+l,'lowerleg01_'+l),comp('lowerleg01_'+l,'foot_'+l),jo);
      mira['upperleg01_'+l]=mira['upperleg02_'+l]=r.meio.clone().sub(P[i]);mira['lowerleg01_'+l]=mira['lowerleg02_'+l]=r.fim.clone().sub(r.meio);
      if(r.falta>.02&&ps['pe_'+l])avisos.push(quem+': a perna não alcança "pe_'+l+'" por '+f2(r.falta)+' m.');
    }
    if(base==='upperarm01')braco(l,P[i]);
    var ux={upperleg01:'lowerleg01',upperleg02:'lowerleg01',lowerleg01:'foot',lowerleg02:'foot',upperarm01:'lowerarm01',upperarm02:'lowerarm01',lowerarm01:'wrist',lowerarm02:'wrist'}[base];
    if(ux&&mira[n]){
      var ini=base.replace(/02$/,'01'),de=rh[no[ux+'_'+l]].clone().sub(rh[no[ini+'_'+l]]).applyQuaternion(w);w.premultiply(entre(de,mira[n]));
      if(base.indexOf('lowerarm')===0){/* a torção da mão começa no antebraço, senão o pulso vira papel de bala */
        var f=mira[n].clone().normalize(),a0=M[l].at.clone().applyQuaternion(w),a1=M[l].at.clone().applyQuaternion(pronto[l]);a0.addScaledVector(f,-a0.dot(f)).normalize();a1.addScaledVector(f,-a1.dot(f)).normalize();
        var an=Math.atan2(a0.clone().cross(a1).dot(f),a0.dot(a1));w.premultiply(new Q().setFromAxisAngle(f,an*(base==='lowerarm01'?.25:.5)))}
    }
    if(base==='foot'&&mira['lowerleg01_'+l])w=alvoP[l].q||eixo(0,1,0,alvoP[l].g);
    if(base==='toe1-1'&&alvoP[l].pt)w=eixo(0,1,0,alvoP[l].g);
    if(base==='wrist')w=pronto[l].clone();
    if(M[l]&&M[l].D[i])w=pronto[l].clone().multiply(M[l].D[i]);
    W[i]=w;
  });
  function braco(l,om){
    var m=M[l],L1=comp('upperarm01_'+l,'lowerarm01_'+l),L2=comp('lowerarm01_'+l,'wrist_'+l),alvo=alvoB[l],fx=ps['_b'+l]||[[m.s*.115,-1,-.04],[m.s*.06,-1,.17]],dica=vet('cotovelo_'+l)||new V3(m.s*.6,-.55,-.7),ex=vet('eixo_'+l),pa=vet('palma_'+l),r,f,q=new Q(),pulso=alvo&&alvo.clone(),d1,d2;
    for(var it=0;it<(alvo?6:1);it++){
      if(alvo){r=alcanca(om,pulso,L1,L2,dica);d1=r.meio.clone().sub(om);d2=r.fim.clone().sub(r.meio)}else{d1=v3(fx[0]);d2=v3(fx[1])}
      f=d2.clone().normalize();var hd=f.clone(),y,z,lim=function(b,c){hd.addScaledVector(b,-hd.dot(b)*c);if(hd.length()<.25)hd.set(0,-1,0).addScaledVector(b,b.y);hd.normalize()};
      if(ex){y=ex.clone().normalize();lim(y,.8);y.addScaledVector(hd,-y.dot(hd)).normalize()}
      else{z=(pa||new V3(-m.s,0,-.25)).clone().normalize();if(pa)lim(z,.85);z.addScaledVector(hd,-z.dot(hd));if(z.length()<.1)z.set(0,-1,0).addScaledVector(hd,hd.y);z.normalize().multiplyScalar(m.pal);y=z.clone().cross(hd)}
      var A0=new THREE.Matrix4().makeBasis(m.de,m.at,m.de.clone().cross(m.at)),A1=new THREE.Matrix4().makeBasis(hd,y,hd.clone().cross(y));q.setFromRotationMatrix(A1.multiply(A0.transpose()));
      if(ex&&m.cabo){/* varinha: o cabo corre quase no sentido dos dedos, e a mão gira em volta dele até o pulso ficar o mais reto possível, com o indicador por cima */
        var E=ex.clone().normalize(),p=f.clone().addScaledVector(new V3(0,1,0),-.3);p.addScaledVector(E,-p.dot(E)).normalize();var e2=m.de.clone().addScaledVector(m.cabo,-m.de.dot(m.cabo)).normalize();
        q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(E,p,E.clone().cross(p)).multiply(new THREE.Matrix4().makeBasis(m.cabo,e2,m.cabo.clone().cross(e2)).transpose()))}
      if(alvo)pulso=alvo.clone().sub(m.pega.clone().applyQuaternion(q));
    }
    if(alvo&&r.falta>.015)avisos.push(quem+': o braço não alcança "mao_'+l+'" por '+f2(r.falta)+' m.');
    mira['upperarm01_'+l]=mira['upperarm02_'+l]=d1;mira['lowerarm01_'+l]=mira['lowerarm02_'+l]=d2;pronto[l]=q;
  }
  /* ---- pele presa nos ossos ---- */
  var X=new Float32Array(N*3),S=new Float32Array(N),ch=no.head,hc=rh[ch],pc=new Float32Array(N),pj=new Float32Array(N),pbr=new Float32Array(N),m4=new THREE.Matrix4(),q3=new V3();
  O.forEach(function(b,i){
    var pw=H.pesos[i],eh=i===ch||b.n==='jaw',e=eh?cab:1;m4.makeRotationFromQuaternion(W[i]);var g=m4.elements,bx=rh[i].x,by=rh[i].y,bz=rh[i].z,px=P[i].x,py=P[i].y,pz=P[i].z,arm=/arm|wrist|finger|metac/.test(b.n);
    if(eh&&b.n==='jaw'){q3.copy(rh[i]).sub(hc).multiplyScalar(cab).add(hc);bx=q3.x;by=q3.y;bz=q3.z;q3.sub(hc).applyQuaternion(W[ch]).add(P[ch]);px=q3.x;py=q3.y;pz=q3.z}
    for(var k=0;k<pw.i.length;k++){
      var o=pw.i[k],w=pw.w[k]/255,x=V[o*3],y=V[o*3+1],z=V[o*3+2];if(eh){pc[o]+=w;if(i!==ch)pj[o]+=w;x=(x-hc.x)*e+hc.x;y=(y-hc.y)*e+hc.y;z=(z-hc.z)*e+hc.z}if(arm)pbr[o]+=w;x-=bx;y-=by;z-=bz;
      X[o*3]+=(g[0]*x+g[4]*y+g[8]*z+px)*w;X[o*3+1]+=(g[1]*x+g[5]*y+g[9]*z+py)*w;X[o*3+2]+=(g[2]*x+g[6]*y+g[10]*z+pz)*w;S[o]+=w;
    }
  });
  for(i=0;i<N;i++)if(S[i]>0){X[i*3]/=S[i];X[i*3+1]/=S[i];X[i*3+2]/=S[i]}
  var naCab=function(nm){var o=H.extra[nm]*3;return new V3(V[o],V[o+1],V[o+2]).sub(hc).multiplyScalar(cab).applyQuaternion(W[ch]).add(P[ch])},pos=function(n,fim){var i=no[n];return fim?rt[i].clone().sub(rh[i]).applyQuaternion(W[i]).add(P[i]):P[i].clone()},pv=function(o){return new V3(X[o*3],X[o*3+1],X[o*3+2])};
  /* ---- malhas ---- */
  function malha(nome,F,folga,pts){
    var de=pts||X,mapa={},p=[],I=[],pega=function(o){var k=mapa[o];if(k==null){k=mapa[o]=p.length/3;p.push(de[o*3],de[o*3+1],de[o*3+2])}return k};
    F.forEach(function(f){var a=f.map(pega);for(var k=1;k+1<a.length;k++)if(a[0]!==a[k]&&a[k]!==a[k+1]&&a[0]!==a[k+1])I.push(a[0],a[k],a[k+1])});
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();var n=g.attributes.normal.array;p=new Float32Array(p);if(folga)for(var i=0;i<p.length;i++)p[i]+=n[i]*folga;return {nome:nome,p:p,n:n,i:I};
  }
  var quads=function(f){var l=H.faces[f],r=[];for(var i=0;i<l.length;i+=4)r.push([l[i],l[i+1],l[i+2],l[i+3]]);return r},cz=hc.z,cy=hc.y,anime=p.rosto==='anime'&&!!lerRosto(),semCabeca=anime||p.rosto==='sem'||p.rosto===false,FC=quads('corpo');
  if(p.rosto==='anime'&&!anime)avisos.push(quem+': o rosto anime ainda não carregou, usei o realista.');
  else if(p.rosto!=null&&!semCabeca&&p.rosto!=='realista'&&p.rosto!==true)avisos.push(quem+': "rosto" é "realista", "anime" ou "sem" (fica só o pescoço, pra tu encaixar outra cabeça).');
  if(p.expressao!=null&&!anime)avisos.push(quem+': "expressao" só vale com "rosto":"anime".');
  var PX=Array.prototype.slice.call(X),PV=Array.prototype.slice.call(V),PB=Array.prototype.slice.call(pbr);
  /* corta uma folha de faces onde h(vértice)=0 e fica com o lado negativo; a borda sai reta e os pontos novos são divididos entre vizinhos */
  function corta(F,h){var ja={};return F.map(function(f){var o=[];f.forEach(function(a,k){var b=f[(k+1)%f.length];if(a===b)return;var A=h(a),B=h(b);if(A<=0)o.push(a);if((A<=0)!==(B<=0)){var c=a<b?a+'_'+b:b+'_'+a;if(ja[c]==null){var u=A/(A-B);ja[c]=PX.length/3;for(var q=0;q<3;q++){PX.push(PX[a*3+q]+(PX[b*3+q]-PX[a*3+q])*u);PV.push(PV[a*3+q]+(PV[b*3+q]-PV[a*3+q])*u)}PB.push(0)}o.push(ja[c])}});return o}).filter(function(f){return f.length>2})}
  if(semCabeca){/* corte inclinado embaixo do queixo, e o pescoço sobe como um tubo por dentro da cabeça que vier */
    var c2=rh[no.neck02],ar={},teto=cy+.02*A,novo={};
    FC=corta(FC,function(o){return PV[o*3+1]+(PV[o*3+2]-c2.z)*.95-c2.y-.006*A});
    FC.forEach(function(f){f.forEach(function(a,k){var b=f[(k+1)%f.length];if(a===b)return;var c=a<b?a+'_'+b:b+'_'+a;if(ar[c])ar[c].n++;else ar[c]={a:a,b:b,n:1}})});
    var sobe=function(o,k){var q=o+'_'+k;if(novo[q]!=null)return novo[q];var i=novo[q]=PX.length/3,u=k/3,x=PV[o*3],y=PV[o*3+1],z=PV[o*3+2],v=new V3(c2.x+(x-c2.x)*(1-.1*u),y+(Math.max(teto,y)-y)*u,c2.z+(z-c2.z)*(1-.1*u)+.006*A*u);PV.push(v.x,v.y,v.z);PB.push(0);v.sub(hc).applyQuaternion(W[ch]).add(P[ch]);var m=u*.8+.2;/* perto do corte ainda acompanha o pescoço */PX.push(v.x*m+(PX[o*3]+0)*(1-m),v.y*m+(PX[o*3+1]+(teto-y)*u*.9)*(1-m),v.z*m+PX[o*3+2]*(1-m));return i};
    Object.keys(ar).forEach(function(k){var e=ar[k];if(e.n!==1||PV[e.a*3+1]<rh[no.spine01].y)return;for(var u=0;u<3;u++){var a0=u?sobe(e.a,u):e.a,b0=u?sobe(e.b,u):e.b;FC.push([b0,a0,sobe(e.a,u+1),sobe(e.b,u+1)])}});
  }
  /* roupa de baixo: sempre presente. Sai do molde que vem na malha, cortado reto nas alturas do repouso */
  var FM=quads('molde').filter(function(f){return f.every(function(o){return PB[o]<.35})}),yj=rh[no.lowerleg01_e].y,yq=rh[no.upperleg01_e].y,yp=rh[no.spine02].y,faixas=[[yj+(yq-yj)*.42,rh[no.spine04].y-.004*A]],FB=[];
  if(fem>=.5)faixas.push([yp-.012*A,rh[no.spine01].y+(rh[no.neck01].y-rh[no.spine01].y)*.12]);
  faixas.forEach(function(z){FB=FB.concat(corta(corta(FM,function(o){return PV[o*3+1]-z[1]}),function(o){return z[0]-PV[o*3+1]}));
    /* a pele de baixo some, com uma sobra na borda: sentado ou de perna aberta ela furava o pano */
    var g=.02*A;FC=FC.filter(function(f){return !f.every(function(o){return PB[o]<.3&&PV[o*3+1]>z[0]+g&&PV[o*3+1]<z[1]-g})})});
  /* ---- roupas: folhas de pano tiradas do molde que envolve o corpo, então nascem na medida e já na pose ----
     Cada ponto guarda: posição na pose (0-2), posição no repouso (3-5, onde se mede e se corta) e quanto é braço (6). */
  function pano(r,k){
    /* quem cobre tronco ou é saia passa por fora da calça, a não ser que peça "por_dentro" */
    var fora=r.por_dentro||r.cobre==='pernas'?0:[].concat(p.roupas).reduce(function(m,q){return q&&q.cobre==='pernas'?Math.max(m,Math.max(.001,num(q.folga,.02))+.009):m},0);
    var tipo=String(r.cobre||'tronco'),n7=7,at=[],I=[],mp={},nomeR=slug(r.nome||tipo),folga=Math.max(.001,num(r.folga,tipo==='pernas'?.02:.01)),dob=clamp01(num(r.dobras,.5)),ras=r.borda==='rasgada'?1:clamp01(num(r.rasgo,0)),R=rng(num(r.semente,k*3.7+5)),fz=[R()*50,R()*50,R()*50];
    if(['tronco','pernas','saia'].indexOf(tipo)<0){avisos.push(quem+': roupa "'+nomeR+'": "cobre" é "tronco", "pernas" ou "saia".');return null}
    var yOmb=rh[no.upperarm01_e].y,yCin=rh[no.spine04].y,yQ=rh[no.upperleg01_e].y,yTor=rh[no.foot_e].y,nk=rh[no.neck01],comp=num(r.comprimento,tipo==='tronco'?0:tipo==='saia'?.35:1),
      alto=tipo==='tronco'?9:yCin+num(r.sobe,0),baixo=tipo==='tronco'?yCin-.02*A-comp*.1*A:yCin-(yCin-yTor)*Math.max(.05,Math.min(1.02,comp));
    /* só o pedaço do molde que interessa, com sobra pra cortar */
    quads(tipo==='saia'?'saia':'molde').forEach(function(f){
      if(f.every(function(o){return V[o*3+1]>alto+.06*A})||f.every(function(o){return V[o*3+1]<baixo-.06*A})||tipo==='pernas'&&f.some(function(o){return pbr[o]>.4}))return;
      var a=f.map(function(o){var i=mp[o];if(i==null){i=mp[o]=at.length;at.push([X[o*3],X[o*3+1],X[o*3+2],V[o*3],V[o*3+1],V[o*3+2],pbr[o]])}return i});for(var q=1;q+1<a.length;q++)if(a[0]!==a[q]&&a[q]!==a[q+1]&&a[0]!==a[q+1])I.push(a[0],a[q],a[q+1])});
    if(!I.length)return null;
    var niv=Math.max(0,Math.min(2,Math.round(num(r.detalhe,2)))),m=[at,I];for(var z=0;z<niv;z++)m=dividir(m[0],m[1]);at=m[0];I=m[1];
    /* ruído suave no espaço do repouso: a dobra fica presa no pano */
    var h3=function(x,y,z){var s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)},ruido=function(x,y,z){var X0=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=function(t){return t*t*(3-2*t)},a=s(x-X0),b=s(y-Y),c=s(z-Z),l=function(p,q,t){return p+(q-p)*t};
      return l(l(l(h3(X0,Y,Z),h3(X0+1,Y,Z),a),l(h3(X0,Y+1,Z),h3(X0+1,Y+1,Z),a),b),l(l(h3(X0,Y,Z+1),h3(X0+1,Y,Z+1),a),l(h3(X0,Y+1,Z+1),h3(X0+1,Y+1,Z+1),a),b),c)};
    var trapo=function(v){return ras?ras*.03*A*(Math.pow(ruido(v[3]*55/A+fz[0],v[4]*9/A,v[5]*55/A+fz[1]),1.6)-.18+.35*(ruido(v[3]*150/A,v[4]*20/A,v[5]*150/A+fz[2])-.5)):0};
    var corte=[];
    if(tipo==='tronco'){
      var ma=clamp01(num(r.manga,0)),dec=r.decote==null?'redondo':String(r.decote),pf=num(r.decote_fundo,dec==='v'?.13*A:dec==='alto'?0:.03*A),lw=.052*A;
      /* manga: corte perpendicular ao braço, contado do ombro (0) ao pulso (1) */
      [1,-1].forEach(function(s){var a=rh[no[s>0?'upperarm01_e':'upperarm01_d']],b=rh[no[s>0?'wrist_e':'wrist_d']],d=b.clone().sub(a),l2=d.lengthSq(),L=Math.sqrt(l2);corte.push(function(v){if(v[3]*s<=0||v[6]<.02&&v[3]*s<a.x*s)return -.05;var t=((v[3]-a.x)*d.x+(v[4]-a.y)*d.y+(v[5]-a.z)*d.z)/l2,cava=(v[3]-a.x)*s-.006*A-.16*Math.max(0,v[4]-a.y),u=clamp01(ma/.16);u=u*u*(3-2*u);return cava*(1-u)+(t-ma*.97)*L*u+trapo(v)*(ma?1:.6)})});
      corte.push(function(v){var f=clamp01((v[5]-nk.z)/(.035*A));f=f*f*(3-2*f);var x=Math.min(1,Math.abs(v[3])/lw),c=dec==='v'?1-x:Math.sqrt(Math.max(0,1-x*x));return v[4]-(nk.y+(dec==='alto'?.03*A:.006*A)-f*pf*c)});
      if(comp<=0||baixo>yQ-.2*A)corte.push(function(v){return v[6]>.5?-1:baixo-v[4]+trapo(v)});
    }else{corte.push(function(v){return v[4]-alto});corte.push(function(v){return baixo-v[4]+trapo(v)})}
    corte.forEach(function(h){m=cortarFolha(at,I,h);at=m[0];I=m[1]});if(!I.length){avisos.push(quem+': roupa "'+nomeR+'": não sobrou pano, confere "comprimento" e "decote".');return null}
    m=enxugar(at,I);at=m[0];I=m[1];
    var n=at.length,base=new Float32Array(n*3),i,q;for(i=0;i<n;i++)for(q=0;q<3;q++)base[i*3+q]=at[i][q];
    var nb=normais(base,I),P2=new Float32Array(n*3),viz=vizinhos(n,I),bufa=clamp01(num(r.bufante,0)),abre=num(r.abre,tipo==='saia'?.12:0);
    /* folga: cola na cintura e solta no resto; "bufante" enche antes da barra, que fica presa */
    var fol=function(v,nx){var y=v[4],f=folga;
      if(tipo==='pernas'){var u=clamp01((yCin-y)/(.09*A));f=.006+(folga-.006)*u;var s=v[3]>0?1:-1;if(nx*s<0)f*=1+.62*nx*s;if(bufa){var d=(y-baixo)/(.075*A);f+=bufa*.034*A*(d<1?Math.sin(clamp01(d)*Math.PI/2):Math.exp(-Math.pow((d-1)/1.7,2)))*(nx*s<0?1+.35*nx*s:1);f*=clamp01(d*2.6+.12)}}
      else if(tipo==='saia')f=folga+Math.max(0,fora-folga)*clamp01((alto-y)/(.05*A))+abre*Math.max(0,alto-y);
      else f=folga*(.55+.45*clamp01((yOmb-y)/(.07*A)))+Math.max(0,fora-folga)*clamp01((yCin+.015*A-y)/(.04*A));
      return f};
    var F0=new Float32Array(n);for(i=0;i<n;i++){F0[i]=fol(at[i],nb[i*3]);for(q=0;q<3;q++)P2[i*3+q]=base[i*3+q]+nb[i*3+q]*F0[i]}
    /* o pano não entra no vinco do corpo: alisa, e devolve pra fora o que encostou demais */
    var voltas=tipo==='saia'?3:Math.round((tipo==='tronco'?14:6)+folga*300);for(z=0;z<voltas;z++){var N2=new Float32Array(P2);for(i=0;i<n;i++){var l=viz.l[i];if(!l.length||viz.b[i])continue;var c=[0,0,0];l.forEach(function(j){for(var q=0;q<3;q++)c[q]+=P2[j*3+q]});for(q=0;q<3;q++)N2[i*3+q]=P2[i*3+q]*.45+c[q]/l.length*.55;
      var d=0;for(q=0;q<3;q++)d+=(N2[i*3+q]-base[i*3+q])*nb[i*3+q];var mn=Math.min(F0[i],folga)*.6;if(d<mn)for(q=0;q<3;q++)N2[i*3+q]+=nb[i*3+q]*(mn-d)}P2=N2}
    /* dobras: cristas finas e compridas. No tronco correm na diagonal e juntam na cintura; na saia caem; na calça, em volta do joelho e da barra */
    if(dob>0){var nn=normais(P2,I);for(i=0;i<n;i++){var v=at[i],x=v[3]/A,y=v[4]/A,w=v[5]/A,am=1,a1,wx=ruido(x*7+fz[0],y*7,w*7)*1.3;
      if(tipo==='saia'){a1=ruido(Math.atan2(x,w)*5.2+fz[0],y*2.2+wx*.4,fz[1]);am=clamp01((alto-v[4])/(.12*A))*1.25}
      else if(tipo==='pernas'){var bd=(v[4]-baixo)/(.1*A),jo=Math.abs(v[4]-rh[no.lowerleg01_e].y)/(.09*A);a1=ruido(x*6+fz[0],y*24+wx*1.6+Math.abs(x)*6,w*6+fz[1]);am=.3+.9*Math.exp(-bd*bd*.7)+.55*Math.exp(-jo*jo)+.4*clamp01(1-(yQ-v[4])/(.12*A))*.6}
      else{var s1=Math.abs(x)*9;a1=ruido(x*5+fz[0],y*17+s1+wx*1.8,w*5+fz[1]);am=.25+1.05*clamp01(1-(v[4]-yCin)/(.2*A))+(v[6]>.3?.5:0)}
      var cr=1-Math.abs(2*a1-1);cr=cr*cr*(3-2*cr);var e=dob*.0165*A*am*(Math.pow(cr,1.5)-.3);if(e<0)e=Math.max(e,-F0[i]*.55);for(q=0;q<3;q++)P2[i*3+q]+=nn[i*3+q]*e}
      var N3=new Float32Array(P2);for(i=0;i<n;i++){var l3=viz.l[i];if(viz.b[i]||!l3.length)continue;for(q=0;q<3;q++){var s3=0;l3.forEach(function(j){s3+=P2[j*3+q]});N3[i*3+q]=P2[i*3+q]*.78+s3/l3.length*.22}}P2=N3}
    /* espessura: a borda vira pra dentro */
    var fin=normais(P2,I),esp=Math.max(.001,num(r.espessura,.004)),Pf=Array.prototype.slice.call(P2),nov={},din=function(o){if(nov[o]!=null)return nov[o];var j=nov[o]=Pf.length/3;for(var q=0;q<3;q++)Pf.push(P2[o*3+q]-fin[o*3+q]*esp);return j},J=I.slice();
    viz.ar.forEach(function(e){var a=din(e[0]),b=din(e[1]);J.push(e[1],e[0],a,e[1],a,b)});
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(Pf,3));g.setIndex(J);g.computeVertexNormals();
    return {nome:nomeR,p:new Float32Array(Pf),n:g.attributes.normal.array,i:J,k:k,
      /* pele tampada: some, com uma sobra perto das bordas */
      tampa:function(o){if(tipo==='saia')return false;var v=[0,0,0,V[o*3],V[o*3+1],V[o*3+2],pbr[o]];if(tipo==='pernas'&&pbr[o]>.3)return false;if(tipo==='tronco'&&(V[o*3+1]<baixo+.02*A&&pbr[o]<.5||V[o*3+1]>nk.y))return false;return corte.every(function(h){return h(v)<-.022*A})}};
  }
  var vest=(Array.isArray(p.roupas)?p.roupas:p.roupas?[p.roupas]:[]).filter(function(r){return r&&typeof r==='object'}).slice(0,12).map(pano).filter(Boolean);
  if(vest.length)FC=FC.filter(function(f){return !f.every(function(o){return o<nc&&vest.some(function(r){return r.tampa(o)})})});
  var R={avisos:avisos,roupas:vest,corpo:malha('corpo',FC,0,PX),base:malha('roupa_base',FB,.0016*A,PX),rosto:null};
  /* ---- marcos do corpo ---- */
  var topo=0,nariz=0,queixo=0,m0=[-9,-9,9];for(i=0;i<nc;i++){if(pc[i]<.5)continue;var vy=V[i*3+1],vz=V[i*3+2];if(vy>m0[0]){m0[0]=vy;topo=i}if(vz>m0[1]&&Math.abs(V[i*3])<.012*A){m0[1]=vz;nariz=i}}
  for(i=0;i<nc;i++)if(Math.abs(V[i*3])<.004*A&&V[i*3+2]>V[nariz*3+2]-.028*A&&V[i*3+1]<V[nariz*3+1]&&V[i*3+1]>V[nariz*3+1]-.06*A&&V[i*3+1]<m0[2]&&pc[i]>.6){m0[2]=V[i*3+1];queixo=i}
  var r3=function(v){return [+v.x.toFixed(3),+v.y.toFixed(3),+v.z.toFixed(3)]},faixa=function(y){/* medida de um corte reto no repouso, sem os braços */var x0=9,x1=-9,z0=9,z1=-9,d=.009*A;for(var i=0;i<nc;i++)if(Math.abs(V[i*3+1]-y)<d&&pbr[i]<.3){x0=Math.min(x0,V[i*3]);x1=Math.max(x1,V[i*3]);z0=Math.min(z0,V[i*3+2]);z1=Math.max(z1,V[i*3+2])}return {y:+(y+desce.y).toFixed(3),largura:+(x1-x0).toFixed(3),fundo:+(z1-z0).toFixed(3),centro_z:+((z0+z1)/2).toFixed(3)}};
  var oe=naCab('olho_e'),od=naCab('olho_d'),pn=pv(nariz),pq=pv(queixo),bo=pn.clone().lerp(pq,.5),T={topo:r3(pv(topo)),olho_e:r3(naCab('olhof_e')),olho_d:r3(naCab('olhof_d')),nariz:r3(pn),queixo:r3(pq),pescoco:r3(pos('neck02')),cabeca:r3(pos('head')),
    medidas:{pescoco:faixa(rh[no.neck02].y),peito:faixa(rh[no.spine02].y+.03*A),cintura:faixa(rh[no.spine04].y),quadril:faixa(yq)}};
  if(semCabeca)['olho_e','olho_d','nariz','queixo'].forEach(function(k){T[k+'_era']=T[k];delete T[k]});
  /* rosto anime: queixo no lugar do queixo que saiu, girando com o osso da cabeça */
  if(anime){var ea=1.17*Math.sqrt(A/1.62)*cab,o0=new V3(0,V[queixo*3+1]+.0074*A,hc.z+.0025*A),gira=function(v){return v.clone().applyQuaternion(W[ch])},poe=function(v){return new V3(v[0]*ea,v[1]*ea,v[2]*ea).add(o0).sub(hc).applyQuaternion(W[ch]).add(P[ch]).toArray()},eu=new THREE.Euler().setFromQuaternion(W[ch]),pa=function(a){return r3(new V3().fromArray(poe(a)))};
    R.anime=rostoAnime(p,poe,gira,avisos,quem);T.queixo=pa([0,0,.09]);T.nariz=pa([0,.0715,.128]);T.olho_e=pa([.036,.108,.09]);T.olho_d=pa([-.036,.108,.09]);T.topo=pa([0,.246,-.01]);
    /* grupo pronto pra cabelo e chapéu: dentro dele o queixo é a origem, a cabeça tem 0,246 de altura e a frente é +Z */
    T.encaixe_cabeca={pos:pa([0,0,0]),rot:[eu.x,eu.y,eu.z].map(function(v){return +(v*180/Math.PI).toFixed(2)}),escala:+ea.toFixed(4)}}
  /* onde nasce o cabelo: a cabeça em medidas próprias (queixo na origem, topo em 0,246, frente em +Z) e a casca do couro cabeludo, centro c e raios r */
  if(anime)R.cab={e:ea,o:o0,c:[0,.15,-.005],r:[.1,.114,.12],anime:true,oy:.026*Math.max(-1.5,Math.min(1.5,num(p.formas&&p.formas.orelha_altura,0))),lx:1+.15*Math.max(-1.5,Math.min(1.5,num(p.formas&&p.formas.rosto_largura,0)))};
  else if(!semCabeca){
    var yt=(V[topo*3+1]-hc.y)*cab+hc.y,yk=(V[queixo*3+1]-hc.y)*cab+hc.y,er=(yt-yk)/.246,cx=0,z0=9,z1=-9;
    for(i=0;i<nc;i++){if(pc[i]<.6)continue;var yy=(V[i*3+1]-hc.y)*cab+hc.y,zz=(V[i*3+2]-hc.z)*cab+hc.z,u=(yy-yk)/er;if(u>.15&&u<.2){cx=Math.max(cx,Math.abs(V[i*3])*cab);z0=Math.min(z0,zz);z1=Math.max(z1,zz)}}
    var zc=(z0+z1)/2,rc0=[cx/er,.106,(z1-z0)/2/er],fk=1;/* o crânio é mais quadrado que um elipsoide: cresce até caber tudo */
    for(i=0;i<nc;i++){if(pc[i]<.6)continue;var hy=((V[i*3+1]-hc.y)*cab+hc.y-yk)/er;if(hy>.14)fk=Math.max(fk,Math.hypot(V[i*3]*cab/er/rc0[0],(hy-.14)/rc0[1],((V[i*3+2]-hc.z)*cab+hc.z-zc)/er/rc0[2]))}
    R.cab={e:er,o:new V3(0,yk,zc),c:[0,.14,0],r:rc0.map(function(v){return v*fk+.001}),k:fk};
  }
  if(p.busto){/* só do peito pra cima: corta reto na pose e fecha embaixo */
    var yb=p.busto===true?P[no.spine01].y-.02*A:Math.max(0,num(p.busto,0));
    [R.corpo,R.base].concat(R.roupas).forEach(function(m){cortaReto(m,yb)});R.roupas=R.roupas.filter(function(m){return m.i.length});
  }
  if(R.cab){var dC=R.cab.o.clone().sub(hc);R.cab.m=new THREE.Matrix4().compose(dC.applyQuaternion(W[ch]).add(P[ch]),W[ch].clone(),new V3(R.cab.e,R.cab.e,R.cab.e))}
  ['e','d'].forEach(function(l){T['ombro_'+l]=r3(pos('upperarm01_'+l));T['cotovelo_'+l]=r3(pos('lowerarm01_'+l));T['pulso_'+l]=r3(pos('wrist_'+l));T['mao_'+l]=r3(P[no['wrist_'+l]].clone().add(M[l].pega.clone().applyQuaternion(W[no['wrist_'+l]])));T['joelho_'+l]=r3(pos('lowerleg01_'+l));T['tornozelo_'+l]=r3(pos('foot_'+l));T['pe_'+l]=r3(pos('toe1-1_'+l))});
  R.pontos=T;
  /* ---- partes coradas: [centro, raio, força, é lábio?, achatado] ---- */
  R.cora=[];['e','d'].forEach(function(l){for(var f=1;f<=5;f++)R.cora.push([pos('finger'+f+'-3_'+l,true).toArray(),.017*A,.45]);R.cora.push([pos('lowerarm01_'+l).toArray(),.03*A,.3],[pos('lowerleg01_'+l).toArray(),.045*A,.28],[pos('toe1-1_'+l,true).toArray(),.034*A,.35])});
  if(semCabeca)return R;
  var fr=function(x,y,z){return new V3(x,y,z).applyQuaternion(W[ch])},dO=oe.clone().sub(od),su=A*cab;
  R.cora.push([pn.toArray(),.013*su,.45]);[1,-1].forEach(function(s){R.cora.push([pn.clone().addScaledVector(dO,s*.62).add(fr(0,.002*su,-.02*su)).toArray(),.026*su,.35])});
  /* lábio: o meio entre o nariz e o queixo, achatado */
  R.cora.push([pn.clone().lerp(pq,.44).toArray(),.0165*su,.7,true,.36]);
  /* ---- olhos, cílio e sobrancelha ---- */
  R.rosto=[];var tubo=function(nome,pts,raio,chato){
    var cv=new THREE.CatmullRomCurve3(pts),n=28,m=8,p=[],nn=[],I=[],fz=fr(0,0,1);for(var i=0;i<=n;i++){var u=i/n,q=cv.getPoint(u),d=cv.getTangent(u),a=fz.clone().addScaledVector(d,-d.dot(fz)).normalize(),b=a.clone().cross(d),r=raio(u);for(var k=0;k<m;k++){var g=k/m*Math.PI*2,e=b.clone().multiplyScalar(Math.cos(g)).addScaledVector(a,Math.sin(g)*chato);p.push(q.x+e.x*r,q.y+e.y*r,q.z+e.z*r);e.normalize();nn.push(e.x,e.y,e.z);if(i<n){var c=i*m+k,h=i*m+(k+1)%m;I.push(c,h,c+m,h,h+m,c+m)}}}
    R.rosto.push({nome:nome,p:new Float32Array(p),n:new Float32Array(nn),i:I});};
  var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(R.corpo.p,3));geo.setIndex(R.corpo.i);var alvoR=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})),rc=new THREE.Raycaster();
  [['e',1,oe],['d',-1,od]].forEach(function(L){
    var l=L[0],s=L[1],c=L[2],ra=naCab('olhof_'+l).distanceTo(c)*.985,ol=entre(new V3(0,1,0),fr(-.02*s,-.02,1));
    /* a esfera do olho em gomos, cada um com o seu material: pupila, íris e branco não se atravessam */
    [['pupila_',0,.24],['iris_',.24,.6],['olho_',.6,Math.PI]].forEach(function(z){var g=new THREE.SphereGeometry(ra,28,z[0]==='olho_'?18:6,0,Math.PI*2,z[1],z[2]-z[1]);g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(ol));var p=g.attributes.position.array,n=new Float32Array(g.attributes.normal.array);p=new Float32Array(p);for(var i=0;i<p.length;i+=3){p[i]+=c.x;p[i+1]+=c.y;p[i+2]+=c.z}R.rosto.push({nome:z[0]+l,p:p,n:n,i:Array.prototype.slice.call(g.index.array)})});
    var pts=[];for(var k=0;k<7;k++)pts.push(naCab('cilio_'+l+k).add(fr(0,.0002*su,.0007*su)));tubo('cilio_'+l,pts,function(u){return su*(.0002+.0006*Math.sin(Math.PI*Math.min(1,u*.7+.08)))},.8);
    var sb=[];[[-.0085,.0092],[-.004,.0108],[.003,.0126],[.0095,.013],[.0155,.0112]].forEach(function(d){var o=c.clone().add(fr(d[0]*s*su,d[1]*su,.12*su));rc.set(o,fr(0,0,-1));var h=rc.intersectObject(alvoR)[0];if(h)sb.push(h.point.add(fr(0,0,-.0003*su)))});
    if(sb.length>2)tubo('sobrancelha_'+l,sb,function(u){return su*(.0005+.0026*Math.pow(Math.sin(Math.PI*Math.min(1,u*.72+.2)),.8)*(u>.75?1-(u-.75)*3.2:1))},.5);
  });
  return R;
}
/* ---------- cabelo do humano: um casco que fecha a cabeça e mechas gordas, cada uma com raiz no couro cabeludo e ponta onde pedirem ----------
   Tudo em medidas da cabeça (queixo na origem, topo em y 0,246, frente em +Z), então o mesmo cabelo serve em qualquer altura, rosto e pose. */
var CAB_LUGAR={topo:[0,90],coroa:[180,52],frente:[0,48],tras:[180,12],nuca:[180,-32],lado:[90,30],tempora:[62,8]},CAB_MAX=200,cabCache={},cabKeys=[];
function cabelo(d,cab,quem,warns){
  if(!cab){warns.push(quem+': "cabelo" precisa de cabeça; com "rosto":"sem" não tem onde prender.');return []}
  if(typeof d!=='object'||Array.isArray(d)){warns.push(quem+': "cabelo" é um objeto: {"material":..., "mechas":[{"nasce":"topo","ponta":[x,y,z]}]}.');return []}
  var chave=JSON.stringify([d,cab.c,cab.r,cab.oy,cab.lx,cab.m.elements]),hit=cabCache[chave];
  if(!hit){hit=cabCache[chave]=montaCabelo(d,cab,quem);cabKeys.push(chave);if(cabKeys.length>12)delete cabCache[cabKeys.shift()]}
  hit.avisos.forEach(function(a){warns.push(a)});return hit.malhas;
}
function montaCabelo(d,cab,quem){
  var V3=THREE.Vector3,avisos=[],C=new V3().fromArray(cab.c),r=cab.r,M=[],G={},R=rng(num(d.semente,7)),
    pele=function(v){return new V3(v.x*r[0],v.y*r[1],v.z*r[2]).add(C)},/* direção -> ponto do couro cabeludo */
    dir=function(q){return new V3((q.x-C.x)/r[0],(q.y-C.y)/r[1],(q.z-C.z)/r[2])},
    fora=function(q){return new V3((q.x-C.x)/r[0]/r[0],(q.y-C.y)/r[1]/r[1],(q.z-C.z)/r[2]/r[2]).normalize()},
    giro=function(g,a){g=rad(g);a=rad(a);return new V3(Math.sin(g)*Math.cos(a),Math.sin(a),Math.cos(g)*Math.cos(a))},
    pt=function(a){return Array.isArray(a)&&a.length>2&&a.slice(0,3).every(function(v){return isFinite(Number(v))})?new V3(+a[0],+a[1],+a[2]):null};
  /* "topo", "nuca_e", [giro, altura] em graus, ou um ponto [x,y,z] que é levado até a pele */
  function raiz(n){
    if(Array.isArray(n)&&n.length===2)return giro(num(n[0],0),num(n[1],0));
    var q=pt(n);if(q){q=dir(q);return q.lengthSq()>1e-9?q.normalize():new V3(0,1,0)}
    var m=/^([a-z]+?)(?:_([ed]))?$/.exec(String(n==null?'topo':n)),l=m&&CAB_LUGAR[m[1]];if(!l)return null;
    var s=m[2]==='d'?-1:1,g=l[0],a=l[1];if(m[2]){if(m[1]==='topo'){g=90;a=62}else if(g===0)g=34;else if(g===180)g=142}
    return giro(g*s,a);
  }
  (Array.isArray(d.mechas)?d.mechas:[]).forEach(function(m,i){
    var nm=quem+': mecha '+(i+1),ler=function(q){
      var a=raiz(q&&q.nasce),b=pt(q&&q.ponta);if(!a){avisos.push(nm+': "nasce" é '+Object.keys(CAB_LUGAR).join(', ')+' (com _e ou _d pro lado), [giro, altura] ou [x,y,z].');return null}
      if(!b){avisos.push(nm+': falta "ponta":[x,y,z].');return null}
      var ps=Array.isArray(q.passa)?(Array.isArray(q.passa[0])?q.passa:[q.passa]).slice(0,5).map(pt).filter(Boolean):[];
      return {a:a,b:b,ps:ps,g:Math.max(.004,Math.min(.4,num(q.grossura,num(m.grossura,.05))))}};
    if(!m||typeof m!=='object')return;var A=ler(m),B=m.ate?ler(Object.assign({nasce:m.nasce,ponta:m.ponta,passa:m.passa},m.ate)):null;if(!A||m.ate&&!B)return;
    var n=B?Math.max(2,Math.min(40,Math.round(num(m.n,3)))):1,va=clamp01(num(m.varia,B?.3:0));
    for(var k=0;k<n;k++){
      var u=n>1?k/(n-1):0,q={g:A.g,a:A.a,b:A.b.clone(),ps:A.ps.map(function(v){return v.clone()}),cv:num(m.curva,.12),ch:clamp01(num(m.chata,.45)),af:clamp01(num(m.afina,.5)),mat:m.material!=null?m.material:d.material,t:1};
      if(B){q.g+=(B.g-A.g)*u;q.a=A.a.clone().lerp(B.a,u);if(q.a.lengthSq()<1e-6)q.a.set(0,0,-1);q.a.normalize();q.b=volta(A.b,B.b,u);if(B.ps.length===A.ps.length)q.ps=A.ps.map(function(v,j){return volta(v,B.ps[j],u)})}
      if(va){var L=q.b.distanceTo(pele(q.a))*va,z=function(){return (R()-.5)*L*.5};q.b.add(new V3(z(),z(),z()));q.g*=1+(R()-.5)*va*.7;q.cv+=(R()-.5)*va*.25}
      q.t=.93+.14*R();M.push(q);
      if(m.espelhar===true||m.espelhar==='x'){if(Math.abs(q.a.x)+Math.abs(q.b.x)<1e-4)continue;var x=function(v){return new V3(-v.x,v.y,v.z)};M.push(Object.assign({},q,{a:x(q.a),b:x(q.b),ps:q.ps.map(x),t:.93+.14*R()}))}
    }
  });
  /* caminho entre duas pontas em volta da cabeça, e não por dentro dela */
  function volta(a,b,u){
    var ga=Math.atan2(a.x,a.z-C.z),gb=Math.atan2(b.x,b.z-C.z),ra=Math.hypot(a.x,a.z-C.z),rb=Math.hypot(b.x,b.z-C.z),dg=gb-ga;if(ra<.02||rb<.02)return a.clone().lerp(b,u);
    if(dg>Math.PI)dg-=2*Math.PI;if(dg<-Math.PI)dg+=2*Math.PI;var g=ga+dg*u,ro=ra+(rb-ra)*u;return new V3(Math.sin(g)*ro,a.y+(b.y-a.y)*u,C.z+Math.cos(g)*ro);
  }
  if(M.length>CAB_MAX){avisos.push(quem+': '+M.length+' mechas é demais, fiquei com '+CAB_MAX+'. Faça mais grossas.');M.length=CAB_MAX}
  function saco(mat){var k=JSON.stringify(mat==null?null:mat);return G[k]||(G[k]={mat:mat,p:[],n:[],t:[],i:[]})}
  if(d.casco!==false)casco(saco(d.material));
  M.forEach(function(q){mecha(q,saco(q.mat))});
  if(cab.anime){/* o rosto anime é só a frente: por dentro vai um crânio cor de pele, senão nuca e orelha ficam abertas */
    var g0=massaGeo({bolas:[{pos:[0,.143,-.014],raio:[.087*Math.min(1,cab.lx),.098,.103]},{pos:[0,.075,-.012],raio:[.068*Math.min(1,cab.lx),.066,.062]}],fusao:.03,detalhe:.6});
    G.pele={mat:'',p:Array.prototype.slice.call(g0.attributes.position.array),n:Array.prototype.slice.call(g0.attributes.normal.array),t:[],i:Array.prototype.slice.call(g0.index.array)};g0.dispose();
  }
  /* casco: cobre o crânio até a nuca, menos o rosto e as orelhas */
  function casco(S){
    var v=clamp01(num(d.volume,.4))*.03+(cab.anime?0:.002),b=[{pos:cab.c,raio:r.map(function(x){return x+v})}],s=[{pos:[0,.055,cab.anime?.12:.115],raio:[r[0]*.98,.137,.112],fusao:.012}];
    b.push({pos:[0,.085,-.045],raio:[r[0]*.86,.06,.06]});var o=cab.anime?[r[0]+.014,.098+cab.oy,-.004,.03,.047,.034]:[r[0]+.012,.062,.004,.03,.05,.034];
    [1,-1].forEach(function(l){s.push({pos:[o[0]*l,o[1],o[2]],raio:o.slice(3),fusao:.006})});
    if(cab.anime)s.push({pos:[0,-.1+(.4-clamp01(num(d.costeleta,.4)))*.13,.1],raio:[.4,.19,.18],fusao:.008});/* da costeleta pra nuca em diagonal: livra a bochecha */
    (Array.isArray(d.bolas)?d.bolas:[]).forEach(function(o){b.push(o)});
    try{var g=massaGeo({bolas:b,tubos:d.tubos,subtrair:{bolas:s},fusao:.025,detalhe:3}),P=g.attributes.position.array,N=g.attributes.normal.array,o=S.p.length/3;
      for(var i=0;i<P.length;i++){S.p.push(P[i]);S.n.push(N[i])}for(i=0;i<P.length;i+=3)S.t.push(.72,.72,.72);Array.prototype.forEach.call(g.index.array,function(x){S.i.push(x+o)});g.dispose();
    }catch(e){avisos.push(quem+': cabelo: '+e.message)}
  }
  function mecha(q,S){
    var s0=pele(q.a),n0=fora(s0),W=q.g/2,H=W*(1-.75*q.ch),L=s0.distanceTo(q.b),pts=[s0],i,j,k,A=14,B=12;
    if(q.ps.length)pts=pts.concat(q.ps);
    else{/* barriga pra fora da cabeça, na perpendicular do caminho */
      var m=s0.clone().lerp(q.b,.5),e=q.b.clone().sub(s0).normalize(),f=fora(m).add(n0);f.addScaledVector(e,-f.dot(e));if(f.lengthSq()<.02)f=new V3(0,1,0).addScaledVector(e,-e.y);if(f.lengthSq()<1e-6)f.set(0,0,1);pts.push(m.addScaledVector(f.normalize(),q.cv*L))}
    pts.push(q.b);
    var cv=new THREE.CatmullRomCurve3(pts,false,'centripetal'),X=[];cv.arcLengthDivisions=60;for(i=0;i<=A;i++)X.push(cv.getPointAt(i/A));
    /* o que passaria por dentro da cabeça escorrega por cima dela */
    var solta=function(p,h){var v=dir(p),l=v.length(),mn=1+h/Math.min(r[0],r[1],r[2]);if(l<mn)p.copy(pele(l>1e-6?v.multiplyScalar(mn/l):new V3(0,mn,0)))};
    for(k=0;k<4;k++){for(i=1;i<A;i++)solta(X[i],H*.35*Math.min(1,i/3)*larg(i/A));if(k<3){var Y=X.map(function(p){return p.clone()});for(i=1;i<A;i++)X[i].lerp(Y[i-1].clone().add(Y[i+1]).multiplyScalar(.5),.4)}}
    var T=X.map(function(p,i){return X[Math.min(A,i+1)].clone().sub(X[Math.max(0,i-1)]).normalize()}),md=A>>1,nm=fora(X[md]),al=Math.pow(Math.abs(T[md].dot(nm)),2);
    /* o lado chato deita na cabeça; mecha que sai reto pra fora vira o lado chato pra frente */
    nm.multiplyScalar(1-al).add(new V3(0,.35,1).multiplyScalar(al));var la=[];la[md]=T[md].clone().cross(nm);if(la[md].lengthSq()<1e-6)la[md].set(1,0,0);la[md].normalize();
    var leva=function(a,i){return a.clone().addScaledVector(T[i],-a.dot(T[i])).normalize()};for(i=md+1;i<=A;i++)la[i]=leva(la[i-1],i);for(i=md-1;i>=0;i--)la[i]=leva(la[i+1],i);
    function larg(u){if(u<.14)return .8+.2*Math.sin(u/.14*Math.PI/2);return Math.max(0,1-Math.pow((u-.14)/.86,2.5-1.6*q.af))}/* larga na raiz e afinando reto; "afina" 0 segura a largura até perto da ponta */
    var o=S.p.length/3,pp=[],ff=[];
    X[-1]=X[0].clone().addScaledVector(n0,-Math.min(.035,W*.8)).addScaledVector(T[0],-.45*W);T[-1]=T[0];la[-1]=la[0];
    for(i=-1;i<A;i++){
      var w=i<0?.55:larg(i/A),up=la[i].clone().cross(T[i]).normalize();
      for(j=0;j<B;j++){var g=j/B*Math.PI*2,c=Math.cos(g),z=Math.sin(g),h=z*(1-.28*c*c)+(z>0?.16*Math.cos(c*7.5)*(1-c*c):0);/* lente com um friso no meio */
        var v=X[i].clone().addScaledVector(la[i],c*W*w).addScaledVector(up,h*H*w);pp.push(v.x,v.y,v.z);
        var to=(.55+.45*clamp01((i/A-.02)/.45))*(z<-.2?.72:z<.2?.86:1)*q.t;S.t.push(to,to,to)}
    }
    pp.push(q.b.x,q.b.y,q.b.z,X[-1].x,X[-1].y,X[-1].z);S.t.push(q.t,q.t,q.t,.5,.5,.5);var fim=(A+1)*B;
    for(i=0;i<A;i++)for(j=0;j<B;j++){var a0=i*B+j,a1=i*B+(j+1)%B;ff.push(a0,a0+B,a1,a1,a0+B,a1+B)}
    for(j=0;j<B;j++){ff.push(A*B+j,fim,A*B+(j+1)%B);ff.push(j,(j+1)%B,fim+1)}
    var nn=normais(pp,ff);for(i=0;i<pp.length;i++){S.p.push(pp[i]);S.n.push(nn[i])}ff.forEach(function(x){S.i.push(x+o)});
  }
  /* da cabeça pra peça */
  var q=new THREE.Matrix3().setFromMatrix4(cab.m),v=new V3();
  return {avisos:avisos,malhas:Object.keys(G).map(function(k,z){var S=G[k];if(!S.i.length)return null;
    for(var i=0;i<S.p.length;i+=3){v.set(S.p[i],S.p[i+1],S.p[i+2]).applyMatrix4(cab.m);S.p[i]=v.x;S.p[i+1]=v.y;S.p[i+2]=v.z;v.set(S.n[i],S.n[i+1],S.n[i+2]).applyMatrix3(q).normalize();S.n[i]=v.x;S.n[i+1]=v.y;S.n[i+2]=v.z}
    return {nome:k==='pele'?'cranio':'cabelo'+(z?'_'+(z+1):''),mat:S.mat,p:S.p,n:S.n,i:S.i,tinta:S.t}}).filter(Boolean)};
}
/* ---------- booleana: cortar, intersectar e unir (biblioteca Manifold, entregue por fora porque carrega de forma assíncrona) ---------- */
var SOL=op&&op.manifold||null;
MATDEF._corte={};/* material de quem corta sem dizer a cor: a parede do furo fica da cor da peça */
function usarSolidos(W){SOL=W}
function precisaSolidos(spec){
  return (function w(l){return (Array.isArray(l)?l:l?[l]:[]).some(function(p){return !!p&&typeof p==='object'&&!!(p.cortar||p.intersectar||p.unir||w(p.partes))})})(spec&&spec.partes);
}
/* Malha -> sólido, com normal e uv viajando junto. O kit repete vértice em cada face: aqui eles são soldados pela posição. null = não é um volume fechado. */
function solido(m,mat,lixo,fontes){
  var g=m.geometry,p=g.attributes.position,nr=g.attributes.normal,uv=g.attributes.uv,ix=g.index,n=p.count,V=new Float32Array(n*8),v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(mat),W={},rep=new Uint32Array(n),de=[],pr=[],I=[],neg=mat.determinant()<0,i;
  for(i=0;i<n;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(mat);var k=Math.round(v.x*1e5)+','+Math.round(v.y*1e5)+','+Math.round(v.z*1e5),w=W[k];
    if(w==null){w=W[k]=i;V[i*8]=v.x;V[i*8+1]=v.y;V[i*8+2]=v.z}else{de.push(i);pr.push(w);V.copyWithin(i*8,w*8,w*8+3)}
    rep[i]=w;v.fromBufferAttribute(nr,i).applyMatrix3(nm).normalize();V[i*8+3]=v.x;V[i*8+4]=v.y;V[i*8+5]=v.z;if(uv){V[i*8+6]=uv.getX(i);V[i*8+7]=uv.getY(i)}
  }
  for(i=0;i<(ix?ix.count:n);i+=3){var a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;if(rep[a]!==rep[b]&&rep[b]!==rep[c]&&rep[a]!==rep[c])I.push(a,neg?c:b,neg?b:c)}
  if(!I.length)return null;
  try{
    var id=SOL.Manifold.reserveIDs(1),s=new SOL.Manifold(new SOL.Mesh({runOriginalID:Uint32Array.of(id),runIndex:Uint32Array.of(0,I.length),numProp:8,vertProperties:V,triVerts:Uint32Array.from(I),mergeFromVert:Uint32Array.from(de),mergeToVert:Uint32Array.from(pr)}));lixo.push(s);fontes[id]={m:m,ref:m.userData.veste};/* o ID diz, no resultado, de que malha veio cada pedaço */
    return s.status()==='NoError'&&!s.isEmpty()&&s.volume()>0?s:null;
  }catch(e){return null}
}
/* Sólido -> [{mt, veste, g}] por material. fontes[id] = malha de onde veio cada pedaço; dono = malha cuja cor vale pra parede do corte */
function pedacos(s,fontes,donoDe){
  var me=s.getMesh(),V=me.vertProperties,np=me.numProp,T=me.triVerts,out=[],por={};
  for(var r=0;r<me.runOriginalID.length;r++){
    var f=fontes[me.runOriginalID[r]],pr=f&&f.m.material.name!=='_corte'?f.m:donoDe,k=pr.material.uuid,q=por[k],ve=pr.userData.veste,
      es=ve&&ve[0]==='uv'&&f&&f.ref&&f.ref[0]==='uv'?f.ref[1]/ve[1]:1;/* a parede do corte vem na escala da primeira peça cortada */
    if(!q){q=por[k]={mt:pr.material,veste:pr.userData.veste,P:[],N:[],U:[]};out.push(q)}
    for(var i=me.runIndex[r];i<me.runIndex[r+1];i+=3){
      var A=[0,1,2].map(function(j){return T[i+j]*np}),a=new THREE.Vector3(V[A[0]],V[A[0]+1],V[A[0]+2]),b=new THREE.Vector3(V[A[1]],V[A[1]+1],V[A[1]+2]),c=new THREE.Vector3(V[A[2]],V[A[2]+1],V[A[2]+2]),face=b.clone().sub(a).cross(c.clone().sub(a));
      if(face.length()<1e-14)continue;
      A.forEach(function(o){var x=V[o+3],y=V[o+4],z=V[o+5],sg=x*face.x+y*face.y+z*face.z<0?-1:1;/* a parede do furo vem com a normal do cortador, virada pra fora dele */
        q.P.push(V[o],V[o+1],V[o+2]);q.N.push(x*sg,y*sg,z*sg);q.U.push(V[o+6]*es,V[o+7]*es)});
    }
  }
  return out.filter(function(q){return q.P.length}).map(function(q){
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q.N,3));
    if(q.veste?q.veste[0]==='uv':q.mt.map||q.mt.emissiveMap)g.setAttribute('uv',new THREE.Float32BufferAttribute(q.U,2));
    return {mt:q.mt,veste:q.veste,g:g};
  });
}
/* Cópia do cortador com IDs novos, onde o pedaço sem cor própria aponta pra peça que está sendo cortada */
function donoDoCorte(s,fontes,dono,guarda){
  var me=s.getMesh(),n=me.runOriginalID.length,id=SOL.Manifold.reserveIDs(n),ids=new Uint32Array(n);
  for(var r=0;r<n;r++){var f=fontes[me.runOriginalID[r]];ids[r]=id+r;fontes[id+r]=f&&f.m.material.name!=='_corte'?f:{m:dono,ref:f&&f.ref}}
  return guarda(new SOL.Manifold(new SOL.Mesh({numProp:me.numProp,vertProperties:me.vertProperties,triVerts:me.triVerts,mergeFromVert:me.mergeFromVert,mergeToVert:me.mergeToVert,runIndex:me.runIndex,runOriginalID:ids})));
}
function malhaDe(q,nome){var m=new THREE.Mesh(q.g,q.mt);m.name=nome;if(q.veste){m.userData.veste=q.veste;revestir(m)}return m}
/* Devolve o objeto já cortado (pode ser outro), ou null se não sobrou nada. montar(lista) constrói as peças que cortam. */
function operar(o,p,montar,aviso){
  if(!SOL){aviso(null);return o}
  var lixo=[],fontes={},guarda=function(s){lixo.push(s);return s};
  function lote(lista,campo){
    lista=Array.isArray(lista)?lista:[lista];var G=montar(lista),S=[],bx=new THREE.Box3(),ref=null;
    localMeshes(o).forEach(function(q){var v=q.m.userData.veste;if(!ref&&v&&v[0]==='uv')ref=v});
    if(ref)G.traverse(function(m){if(m.isMesh&&m.material.name==='_corte')encaixar(m,ref[1],ref[2],m.userData.modo,ref[4])});
    localMeshes(G).forEach(function(q){var s=solido(q.m,q.mat,lixo,fontes);if(!s){aviso('"'+campo+'": "'+q.m.name+'" não é um volume fechado, ignorei.');return}S.push(s);bx.union(new THREE.Box3().setFromBufferAttribute(q.m.geometry.attributes.position).applyMatrix4(q.mat))});
    return S.length?{s:S.length>1?guarda(SOL.Manifold.union(S)):S[0],b:bx}:null;
  }
  try{
    var corte=p.cortar?lote(p.cortar,'cortar'):null,dentro=p.intersectar?lote(p.intersectar,'intersectar'):null,L=localMeshes(o),junta=[],mexeu=0;
    for(var i=0;i<L.length;i++){
      var m=L[i].m,mat=L[i].mat,bx=new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position).applyMatrix4(mat),toca=corte&&corte.b.intersectsBox(bx);
      if(!toca&&!dentro&&!p.unir)continue;
      var s=solido(m,mat,lixo,fontes);
      if(!s){aviso('"'+(m.name||p.nome)+'" não é um volume fechado: ficou de fora do corte.');continue}
      if(p.unir&&(toca||dentro)&&L.length>1){/* na união vários donos dividem o mesmo cortador: refaz ele pra parede saber de quem é */
        if(toca)s=guarda(s.subtract(donoDoCorte(corte.s,fontes,m,guarda)));if(dentro)s=guarda(s.intersect(donoDoCorte(dentro.s,fontes,m,guarda)));
      }else{if(toca)s=guarda(s.subtract(corte.s));if(dentro)s=guarda(s.intersect(dentro.s))}
      mexeu++;
      if(p.unir){junta.push({s:s,m:m});continue}
      var volta=mat.clone().invert(),qs=pedacos(s,fontes,m);
      qs.forEach(function(q){q.g.applyMatrix4(volta);if(mat.determinant()<0)for(var a=['position','normal','uv'],j=0;j<3;j++){var t=q.g.attributes[a[j]];if(t)for(var z=t.itemSize,k=0;k<t.count;k+=3)for(var c=0;c<z;c++){var x=t.array[(k+1)*z+c];t.array[(k+1)*z+c]=t.array[(k+2)*z+c];t.array[(k+2)*z+c]=x}}});
      if(qs.length===1&&qs[0].mt===m.material){m.geometry.dispose();m.geometry=qs[0].g;revestir(m);continue}
      var novo=null;
      if(qs.length){novo=new THREE.Group();novo.name=m.name;novo.position.copy(m.position);novo.quaternion.copy(m.quaternion);novo.scale.copy(m.scale);novo.userData=m.userData;m.children.slice().forEach(function(c){novo.add(c)});qs.forEach(function(q){novo.add(malhaDe(q,q.mt===m.material?'corpo':'corte'))})}
      if(m===o){if(!novo)return null;o=novo}else{var pai=m.parent;if(novo)pai.children[pai.children.indexOf(m)]=novo,novo.parent=pai,m.parent=null;else pai.remove(m)}
    }
    if(p.unir&&junta.length){
      var tudo=junta.length>1?guarda(SOL.Manifold.union(junta.map(function(j){return j.s}))):junta[0].s,partes=pedacos(tudo,fontes,junta[0].m);
      junta.forEach(function(j){if(j.m!==o)j.m.parent.remove(j.m)});
      (function poda(g){g.children.slice().forEach(function(c){poda(c);if(!c.isMesh&&!c.children.length)g.remove(c)})})(o);
      partes.forEach(function(q){o.add(malhaDe(q,slug(q.mt.name)))});
    }
    if(!mexeu)aviso('o corte não encosta em nada: confere as posições, que são contadas a partir do "pos" da própria peça.');
    var sobrou=false;o.traverse(function(m){if(m.isMesh&&m.geometry.attributes.position.count)sobrou=true});return sobrou?o:null;
  }finally{lixo.forEach(function(s){try{s.delete()}catch(e){}})}
}
/* Ordem de montagem: quem se espalha sobre um "alvo" espera ele ficar pronto, não importa a ordem escrita */
/* ---------- pano: tecido de verdade, por física. Cai em cima de outras peças, ou pende dos pontos presos ---------- */
/* Distância até a superfície, numa grade: perto dela é exata, longe só diz se está dentro ou fora */
/* Um campo por sólido, e vale o menor: pé de mesa que entra no tampo não abre buraco */
function campoSolido(LT){
  var lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],i,j,k,cx=LT.map(function(T){var a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(var i=0;i<T.length;i++){var j=i%3;a[j]=Math.min(a[j],T[i]);b[j]=Math.max(b[j],T[i])}for(j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],b[j])}return [a,b]});
  var h=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2],.01)/52,o=lo.map(function(v){return v-3*h}),n=[0,1,2].map(function(a){return Math.ceil((hi[a]-lo[a])/h)+7}),nx=n[0],ny=n[1],R=new Float32Array(nx*ny*n[2]).fill(2.5*h),tri=new THREE.Triangle(),p=new THREE.Vector3(),q=new THREE.Vector3(),nm=new THREE.Vector3();
  LT.forEach(function(T,u){
    var w0=[0,1,2].map(function(c){return Math.max(0,Math.floor((cx[u][0][c]-o[c])/h)-2)}),w1=[0,1,2].map(function(c){return Math.min(n[c]-1,Math.ceil((cx[u][1][c]-o[c])/h)+2)}),mx=w1[0]-w0[0]+1,my=w1[1]-w0[1]+1,mz=w1[2]-w0[2]+1,tot=mx*my*mz,V=new Float32Array(tot).fill(1e9),S=new Float32Array(tot);
    for(var t=0;t<T.length;t+=9){
      tri.a.set(T[t],T[t+1],T[t+2]);tri.b.set(T[t+3],T[t+4],T[t+5]);tri.c.set(T[t+6],T[t+7],T[t+8]);if(tri.getArea()<1e-12)continue;tri.getNormal(nm);
      var a=[0,1,2].map(function(c){return Math.max(w0[c],Math.floor((Math.min(T[t+c],T[t+3+c],T[t+6+c])-o[c])/h-1.6))}),b=[0,1,2].map(function(c){return Math.min(w1[c],Math.ceil((Math.max(T[t+c],T[t+3+c],T[t+6+c])-o[c])/h+1.6))});
      for(k=a[2];k<=b[2];k++)for(j=a[1];j<=b[1];j++)for(i=a[0];i<=b[0];i++){
        p.set(o[0]+i*h,o[1]+j*h,o[2]+k*h);tri.closestPointToPoint(p,q);q.subVectors(p,q);var d=q.length(),s=d>1e-9?q.dot(nm)/d:1,c=i-w0[0]+mx*(j-w0[1]+my*(k-w0[2]));
        /* na quina, dois triângulos empatam: vale o que está mais de frente */
        if(d<V[c]-h*1e-4){V[c]=d;S[c]=s}else if(d<V[c]+h*1e-4&&Math.abs(s)>Math.abs(S[c]))S[c]=s}
    }
    for(i=0;i<tot;i++)if(V[i]<1e8&&S[i]<0)V[i]=-V[i];
    /* o que ninguém alcançou é fora se dá pra chegar pela borda; senão é miolo */
    var fila=[],v=new Uint8Array(tot),x,y,z;for(z=0;z<mz;z++)for(y=0;y<my;y++)for(x=0;x<mx;x++)if(!x||!y||!z||x===mx-1||y===my-1||z===mz-1){var c0=x+mx*(y+my*z);if(V[c0]>1e8){v[c0]=1;fila.push(c0)}}
    while(fila.length){var c1=fila.pop();x=c1%mx;y=((c1/mx)|0)%my;z=(c1/mx/my)|0;[[x-1,y,z],[x+1,y,z],[x,y-1,z],[x,y+1,z],[x,y,z-1],[x,y,z+1]].forEach(function(w){if(w[0]<0||w[1]<0||w[2]<0||w[0]>=mx||w[1]>=my||w[2]>=mz)return;var e=w[0]+mx*(w[1]+my*w[2]);if(!v[e]&&V[e]>1e8){v[e]=1;fila.push(e)}})}
    for(z=0;z<mz;z++)for(y=0;y<my;y++)for(x=0;x<mx;x++){i=x+mx*(y+my*z);var val=V[i]>1e8?v[i]?2.5*h:-2.5*h:V[i],g=x+w0[0]+nx*(y+w0[1]+ny*(z+w0[2]));if(val<R[g])R[g]=val}
  });
  return {V:R,o:o,n:n,h:h,topo:hi[1],base:lo[1]};
}
var panoCache={},panoKeys=[];
/* o: {LX,LZ,redondo,rig,atrito,pin,franzir,vento,chao,niveis,semente,esp,m4 (de onde parte)}, G = campo da peça embaixo */
function tecer(o,G){
  var sm=o.semente,rnd=function(){sm=sm*16807%2147483647;return sm/2147483647-.5},P,Q,n0,m0,V=G&&G.V,gx=G&&G.n[0],gy=G&&G.n[1],gz=G&&G.n[2],gh=G&&G.h,go=G&&G.o,ondas=Math.max(3,Math.round(o.LX*(.35+o.franzir)/.13)),r=o.esp/2+.0025;
  /* cantos: do quadrado ao círculo, sem serrilhar a borda */
  var rx=function(u,v){return u*(1-o.redondo+o.redondo*Math.sqrt(1-v*v/2))},rz=function(u,v){return v*(1-o.redondo+o.redondo*Math.sqrt(1-u*u/2))};
  o.niveis.forEach(function(nv,q){
    var n=nv[0],m=nv[1],N=n*m,A=new Float64Array(N*3),D=new Float64Array(N*2),W=new Float64Array(N).fill(1),i,j,k,c,v3=new THREE.Vector3();
    for(j=0;j<m;j++)for(i=0;i<n;i++){
      k=j*n+i;var u=i/(n-1)*2-1,v=j/(m-1)*2-1,x=rx(u,v)*o.LX/2,z=rz(u,v)*o.LZ/2;D[k*2]=x;D[k*2+1]=z;
      if(!q){v3.set(x*(1-o.franzir),o.franzir?Math.sin((i/(n-1))*ondas*Math.PI*2)*o.LX*(1-o.franzir)/ondas*.42*Math.sqrt(o.franzir):0,z).applyMatrix4(o.m4);A[k*3]=v3.x+rnd()*.002;A[k*3+1]=v3.y+rnd()*.003;A[k*3+2]=v3.z+rnd()*.002}
      else{var X=i/(n-1)*(n0-1),Y=j/(m-1)*(m0-1),I=Math.min(n0-2,X|0),J=Math.min(m0-2,Y|0),a=X-I,b=Y-J;for(c=0;c<3;c++)A[k*3+c]=(P[(J*n0+I)*3+c]*(1-a)+P[(J*n0+I+1)*3+c]*a)*(1-b)+(P[((J+1)*n0+I)*3+c]*(1-a)+P[((J+1)*n0+I+1)*3+c]*a)*b+rnd()*o.LX/n*.02}
    }
    o.pin.forEach(function(p){if(p==='cima')for(i=0;i<n;i++)W[i]=0;else W[Math.round(clamp01(p[1])*(m-1))*n+Math.round(clamp01(p[0])*(n-1))]=0});
    P=A;Q=P.slice();n0=n;m0=m;
    var ea=[],eb=[],ed=[],ew=[],liga=function(a,b,w){if(!W[a]&&!W[b])return;ea.push(a);eb.push(b);ed.push(Math.hypot(D[a*2]-D[b*2],D[a*2+1]-D[b*2+1]));ew.push(w)};
    for(var par=0;par<2;par++)for(j=0;j<m;j++)for(i=par;i+1<n;i+=2)liga(j*n+i,j*n+i+1,1);for(par=0;par<2;par++)for(j=par;j+1<m;j+=2)for(i=0;i<n;i++)liga(j*n+i,j*n+i+n,1);
    for(j=0;j+1<m;j++)for(i=0;i+1<n;i++){liga(j*n+i,j*n+i+n+1,.35);liga(j*n+i+1,j*n+i+n,.35)}
    /* dobrar custa: molas entre pontos distantes, que só empurram. É a rigidez do tecido */
    var fio=ea.length,rg=.012+.5*o.rig*o.rig;(o.rig>.55?[2,4,8]:[2,4]).forEach(function(s,z){var w=rg/(1+.6*z);for(j=0;j<m;j++)for(i=0;i<n;i++){if(i+s<n)liga(j*n+i,j*n+i+s,w);if(j+s<m)liga(j*n+i,(j+s)*n+i,w)}});
    /* ninguém fica mais longe do ponto preso do que o tecido alcança: sem isto, cortina comprida estica feito borracha */
    var ps=[],pd=new Int32Array(N).fill(-1),pl=new Float64Array(N);for(k=0;k<N;k++)if(!W[k])ps.push(k);
    if(ps.length)for(k=0;k<N;k++)if(W[k]){var mn=1e9;for(c=0;c<ps.length;c++){var ds=Math.hypot(D[k*2]-D[ps[c]*2],D[k*2+1]-D[ps[c]*2+1]);if(ds<mn){mn=ds;pd[k]=ps[c]}}pl[k]=mn*1.01}
    var Ea=Int32Array.from(ea),Eb=Int32Array.from(eb),Ed=Float64Array.from(ed),Ew=Float64Array.from(ew),E=Ea.length,dt=q?1/140:1/80,/* a forma sai da malha grossa; com o peso cheio, a fina estica antes de conseguir corrigir */g=[o.vento[0]*2,o.vento[1]*2-9.8,o.vento[2]*2].map(function(v){return v*dt*dt*[1,.3,.14][Math.min(q,2)]}),sopra=Math.hypot(o.vento[0],o.vento[1],o.vento[2])>0;
    var fim=q===o.niveis.length-1?12:24;/* últimos passos: só acerta o comprimento dos fios, sem peso */
    for(var p=0;p<nv[2]+fim;p++){
      var am=p>nv[2]*.72?.9:.985,so=p>=nv[2];
      for(k=0;k<N;k++){if(!W[k]||so)continue;var raj=sopra?.75+.35*Math.sin(P[k*3]*7+P[k*3+1]*5+p*.09)+.25*Math.sin(P[k*3+2]*9-P[k*3+1]*8+p*.05):1;for(c=0;c<3;c++){var y=k*3+c,vv=(P[y]-Q[y])*am;Q[y]=P[y];P[y]+=vv+(c===1?g[1]:g[c]*raj)}}
      for(var it=0;it<nv[3]+(so?8:0);it++){
        for(var e=0,ee=so?fio:E;e<ee;e++){
          i=Ea[e];j=Eb[e];var ax=i*3,bx=j*3,dx=P[bx]-P[ax],dy=P[bx+1]-P[ax+1],dz=P[bx+2]-P[ax+2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-9;if(e>=fio&&l>Ed[e])continue;
          var s=(l-Ed[e])/l*Ew[e]/(W[i]+W[j]),wa=s*W[i],wb=s*W[j];P[ax]+=dx*wa;P[ax+1]+=dy*wa;P[ax+2]+=dz*wa;P[bx]-=dx*wb;P[bx+1]-=dy*wb;P[bx+2]-=dz*wb;
        }
        for(k=0;k<N;k++){
          if(!W[k])continue;var t=k*3;
          if(pd[k]>=0){var pp=pd[k]*3,ux=P[t]-P[pp],uy=P[t+1]-P[pp+1],uz=P[t+2]-P[pp+2],ul=Math.sqrt(ux*ux+uy*uy+uz*uz);if(ul>pl[k]){var uf=pl[k]/ul;P[t]=P[pp]+ux*uf;P[t+1]=P[pp+1]+uy*uf;P[t+2]=P[pp+2]+uz*uf}}
          if(V){
            var fx=(P[t]-go[0])/gh,fy=(P[t+1]-go[1])/gh,fz=(P[t+2]-go[2])/gh,ix=fx|0,iy=fy|0,iz=fz|0;
            if(fx>0&&fy>0&&fz>0&&ix<gx-1&&iy<gy-1&&iz<gz-1){
              fx-=ix;fy-=iy;fz-=iz;var b0=ix+gx*(iy+gy*iz),a00=V[b0],a10=V[b0+1],a01=V[b0+gx],a11=V[b0+gx+1],b1=b0+gx*gy,c00=V[b1],c10=V[b1+1],c01=V[b1+gx],c11=V[b1+gx+1],
                m0_=a00+(a10-a00)*fx,m1=a01+(a11-a01)*fx,m2=c00+(c10-c00)*fx,m3=c01+(c11-c01)*fx,f0=m0_+(m1-m0_)*fy,f1=m2+(m3-m2)*fy,dd=f0+(f1-f0)*fz;
              if(dd<r){
                var nX=((a10-a00)*(1-fy)+(a11-a01)*fy)*(1-fz)+((c10-c00)*(1-fy)+(c11-c01)*fy)*fz,nY=(m1-m0_)*(1-fz)+(m3-m2)*fz,nZ=f1-f0,nl=Math.sqrt(nX*nX+nY*nY+nZ*nZ)||1e-9,em=Math.min(r-dd,gh*.8)/nl;
                P[t]+=nX*em;P[t+1]+=nY*em;P[t+2]+=nZ*em;for(c=0;c<3;c++)Q[t+c]+=(P[t+c]-Q[t+c])*o.atrito*.35;
              }
            }
          }
          if(o.chao!=null&&P[t+1]<o.chao+r){P[t+1]=o.chao+r;Q[t]+=(P[t]-Q[t])*o.atrito;Q[t+2]+=(P[t+2]-Q[t+2])*o.atrito}
        }
      }
    }
  });
  /* alisada final: o tecido não copia as facetas da peça de baixo */
  for(var z=0;z<4;z++){var R=P.slice();for(var j=0;j<m0;j++)for(var i=0;i<n0;i++){if(o.pin.length&&(j===0||j===m0-1||i===0||i===n0-1))continue;var k=(j*n0+i)*3,li=i>0&&i<n0-1,lj=j>0&&j<m0-1;for(var c=0;c<3;c++){var s=0,q=0;if(li){s+=P[k-3+c]+P[k+3+c];q+=2}if(lj){s+=P[k-n0*3+c]+P[k+n0*3+c];q+=2}if(q)R[k+c]=P[k+c]*.5+s/q*.5}if(o.chao!=null&&R[k+1]<o.chao+r)R[k+1]=o.chao+r}P=R}
  return {P:P,n:n0,m:m0};
}
/* alvos: objetos já montados no mesmo grupo. A conta é nas coordenadas do grupo, e volta pras da peça no fim */
function pano(p,mk,alvos,seed,warns){
  var quem='"'+(p.nome||'pano')+'"',ta=Array.isArray(p.tamanho)?p.tamanho:[p.tamanho,p.tamanho],LX=Math.max(.02,num(ta[0],1)),LZ=Math.max(.02,num(ta[1],LX)),T=[],G=null,red=p.redondo===true?1:clamp01(num(p.redondo,0)),pr=p.preso,pin=[],rot=arr3(p.rot,0),es=p.escala!=null&&!Array.isArray(p.escala)?num(p.escala,1)||1:1;
  if(pr==='cima')pin=['cima'];else if(pr==='cantos')pin=[[0,0],[1,0]];else if(Array.isArray(pr))pin=pr.filter(function(q){return Array.isArray(q)&&q.length>1}).map(function(q){return [num(q[0],0),num(q[1],0)]});else if(pr!=null)warns.push(quem+': "preso" é "cima", "cantos" ou uma lista de [u,v] de 0 a 1.');
  alvos.forEach(function(al){al.updateMatrix();localMeshes(al).forEach(function(q){var mx=al.matrix.clone().multiply(q.mat),gp=q.m.geometry.attributes.position,ix=q.m.geometry.index,c=ix?ix.count:gp.count,v=new THREE.Vector3(),vira=mx.determinant()<0,U=[];if(q.m.userData.mechas||q.m.userData.pano)return;for(var i=0;i+2<c;i+=3)(vira?[0,2,1]:[0,1,2]).forEach(function(k){v.fromBufferAttribute(gp,ix?ix.getX(i+k):i+k).applyMatrix4(mx);U.push(v.x,v.y,v.z)});if(U.length)T.push(U)})});
  if(T.length)G=campoSolido(T);
  var pos=arr3(p.pos,0),esp=Math.max(0,num(p.espessura,.003)),vento=arr3(p.vento,0),det=Math.max(.4,Math.min(2,num(p.detalhe,1)));
  /* sem altura dada, parte logo acima da peça */
  var de=pos.slice();if(G&&!(Array.isArray(p.pos)&&num(p.pos[1],0)>0)&&!pin.length)de[1]=G.topo+esp+.012;
  var m4=new THREE.Matrix4().compose(new THREE.Vector3().fromArray(de),new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(rot[0]),rad(rot[1]),rad(rot[2]))),new THREE.Vector3(es,es,es)),
    niveis=[[34,250,26],[66,150,18],[106,90,14]].map(function(q){var g=q[0]*Math.sqrt(det),a=LX>=LZ?1:LX/LZ,b=LX>=LZ?LZ/LX:1;return [Math.max(5,Math.round(g*a)),Math.max(5,Math.round(g*b)),q[1],q[2]]}),
    o={LX:LX*es,LZ:LZ*es,redondo:red,rig:clamp01(num(p.rigidez,.12)),atrito:clamp01(num(p.atrito,.75)),pin:pin,franzir:Math.min(.85,clamp01(num(p.franzir,0))),vento:vento,chao:p.chao===false?null:num(p.chao,0),niveis:niveis,semente:Math.max(1,Math.round(num(p.semente,3))),esp:esp,m4:m4};
  o.LX/=1;var i,h=2166136261;T.forEach(function(U){for(var i=0;i<U.length;i+=7)h=Math.imul(h^Math.round(U[i]*1e4),16777619)>>>0});
  var chave=JSON.stringify([o.LX,o.LZ,red,o.rig,o.atrito,pin,o.franzir,vento,o.chao,niveis,o.semente,esp,m4.elements,T.length,h]),R=panoCache[chave];
  if(es!==1){o.m4=m4.clone().multiply(new THREE.Matrix4().makeScale(1/es,1/es,1/es))}
  if(!R){R=panoCache[chave]=tecer(o,G);panoKeys.push(chave);if(panoKeys.length>16)delete panoCache[panoKeys.shift()]}
  var n=R.n,m=R.m,N=n*m,I=[],j,k,volta=new THREE.Matrix4().compose(new THREE.Vector3().fromArray(pos),new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(rot[0]),rad(rot[1]),rad(rot[2]))),new THREE.Vector3(es,es,es)).invert(),g=new THREE.BufferGeometry();
  for(j=0;j+1<m;j++)for(i=0;i+1<n;i++){k=j*n+i;I.push(k,k+n,k+1,k+1,k+n,k+n+1)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(R.P),3));g.setIndex(I);g.computeVertexNormals();
  var A=g.attributes.position.array,B=g.attributes.normal.array,F=esp>0?2:1,X=new Float32Array(N*3*F),Y=new Float32Array(N*3*F),U=new Float32Array(N*2*F),v=new THREE.Vector3(),J=I.slice();
  for(k=0;k<N;k++)for(var f=0;f<F;f++){var w=(f*N+k)*3,sg=f?-1:1;for(var c=0;c<3;c++){X[w+c]=A[k*3+c]+B[k*3+c]*sg*esp/2;Y[w+c]=B[k*3+c]*sg}U[(f*N+k)*2]=k%n/(n-1)*LX;U[(f*N+k)*2+1]=(1-Math.floor(k/n)/(m-1))*LZ}
  if(F>1){
    for(i=0;i<I.length;i+=3)J.push(I[i]+N,I[i+2]+N,I[i+1]+N);
    /* a barra fecha as duas faces */
    var bd=[];for(i=0;i<n;i++)bd.push(i);for(j=1;j<m;j++)bd.push(j*n+n-1);for(i=n-2;i>=0;i--)bd.push((m-1)*n+i);for(j=m-2;j>0;j--)bd.push(j*n);
    bd.forEach(function(a,q){var b=bd[(q+1)%bd.length];J.push(a,b,a+N,b,b+N,a+N)});
  }
  var L=new THREE.BufferGeometry();L.setAttribute('position',new THREE.BufferAttribute(X,3));L.setAttribute('normal',new THREE.BufferAttribute(Y,3));L.setAttribute('uv',new THREE.BufferAttribute(U,2));L.setIndex(J);L.applyMatrix4(volta);g.dispose();
  var o3=new THREE.Mesh(L,getMat(mk));o3.userData.pano={n:n,m:m};return o3;
}
function acharAlvo(list,nome){var i=list.findIndex(function(p){return p&&p.nome===nome});return i>=0?i:list.findIndex(function(p){return p&&p.nome&&slug(p.nome)===slug(nome)})}
function alvosDe(nomes,list,parent,base,p,warns,rep){
  var R=[];[].concat(nomes==null?[]:nomes).forEach(function(q){var ia=acharAlvo(list||[],q),ch=ia<0||list[ia]===p?null:(base||[]).concat(ia).join('.'),l=ch==null?[]:parent.children.filter(function(o){return o.userData.pkey===ch});if(!l.length&&!rep)warns.push('"'+(p.nome||'pano')+'": não achei "'+q+'" no mesmo grupo pra cair em cima.');R=R.concat(l)});return R;
}
function ordemAlvo(list){
  var r=[],v={};
  function vai(k){if(v[k])return;v[k]=1;var a=[].concat(list[k]&&list[k].distribuir&&list[k].distribuir.alvo,list[k]&&list[k].tipo==='pano'?list[k].sobre:null);a.forEach(function(a){if(a==null)return;var j=acharAlvo(list,a);if(j>=0)vai(j)});r.push(k)}
  list.forEach(function(_,k){vai(k)});return r;
}
/* Giro de quem segue uma curva, sem tombar de lado: o "lado" da peça fica na horizontal, e num trecho a pino vale o de antes */
function trilho(curve,frente){
  var N=160,L=[],ant=new THREE.Vector3(1,0,0),up=new THREE.Vector3(0,1,0);
  for(var i=0;i<=N;i++){
    var t=curve.getTangentAt(i/N).normalize(),s=up.clone().cross(t);
    if(s.length()<.12){s=ant.clone().addScaledVector(t,-ant.dot(t));if(s.length()<1e-6)s=new THREE.Vector3(0,0,1).cross(t)}else if(i&&s.dot(ant)<0)s.negate();
    ant=s.normalize();L.push(s);
  }
  return function(u){
    var t=curve.getTangentAt(u).normalize(),s=L[Math.round(u*N)].clone();s.addScaledVector(t,-s.dot(t)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(frente?new THREE.Matrix4().makeBasis(s,t.clone().cross(s),t):new THREE.Matrix4().makeBasis(s,t,s.clone().cross(t)));
  };
}
/* distribuir: cópias ao longo de uma curva, sobre uma superfície ou numa grade, com escala que afunila e variação por semente.
   Devolve [{pos,quat,escala}] somados ao "pos" e ao "rot" da peça. */
var MAXCOPIAS=240,LADOS={cima:[0,1,0],baixo:[0,-1,0],frente:[0,0,1],tras:[0,0,-1],direita:[1,0,0],esquerda:[-1,0,0]};
function placements(p,parent,idx,warns,list,base){
  var d=p.distribuir;if(!d||typeof d!=='object')return null;
  var quem=p.nome?'"'+p.nome+'"':'distribuir',em=String(d.em||(d.alvo||d.forma?'superficie':d.grade?'grade':'curva')),pede=Math.max(1,Math.round(num(d.n,8))),
    R=rng(num(d.semente,idx*1.731+7)),varr=clamp01(num(d.variacao,0)),rv=Math.abs(num(d.rotacao_var,0)),out=[];
  if(p.repetir&&Number(p.repetir.n)>1)warns.push(quem+' tem "distribuir" e "repetir": vale só o "distribuir".');
  function poe(pos,t,quat){
    var q=quat?quat.clone():new THREE.Quaternion(),g=function(){return rad((R()-.5)*2*rv)};
    if(rv)q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(g(),g(),g())));
    out.push({pos:pos,quat:q,escala:Math.max(.01,naLista(d.escala,t,1)*(1+(R()-.5)*2*varr))});
  }
  var limite=function(q){if(q>MAXCOPIAS)warns.push(quem+' pediu '+q+' cópias; fiz '+MAXCOPIAS+', que é o máximo.');return Math.min(MAXCOPIAS,q)};
  if(em==='curva'){
    var pts=P3(d.pontos,'distribuir em curva'),fecha=!!d.fechada&&pts.length>2,curve=new THREE.CatmullRomCurve3(pts,fecha,'centripetal'),n=limite(pede),vao=curve.getLength()/n*.5*varr,
      gira=d.orientar==='tangente'||d.orientar==='frente'?trilho(curve,d.orientar==='frente'):null;
    for(var i=0;i<n;i++){
      var t=fecha?i/n:n>1?i/(n-1):0,pos=curve.getPointAt(t),quat=gira&&gira(t);
      if(varr)pos.add(new THREE.Vector3((R()-.5)*vao,(R()-.5)*vao,(R()-.5)*vao));
      poe(pos,t,quat);
    }
  }else if(em==='grade'){
    var G=[0,1,2].map(function(k){return Math.max(1,Math.round(num(Array.isArray(d.grade)?d.grade[k]:k?1:pede,1)))}),ps=vec3(d.passo,[.1,.1,.1]).toArray(),tot=G[0]*G[1]*G[2],ate=limite(tot);
    for(var c=0;c<ate;c++){var g=[Math.floor(c/(G[1]*G[2])),Math.floor(c/G[2])%G[1],c%G[2]].map(function(v,k){return (v-(G[k]-1)/2)*ps[k]});poe(new THREE.Vector3(g[0],g[1],g[2]),tot>1?c/(tot-1):0,null)}
  }else if(em==='superficie'){
    if(d.lado!=null&&!LADOS[d.lado])warns.push(quem+': "lado" tem que ser '+Object.keys(LADOS).join(', ')+'; ignorei "'+d.lado+'".');
    var dir=d.direcao?vec3(d.direcao,[0,1,0]).normalize():LADOS[d.lado]?vec3(LADOS[d.lado]):null,min=dir?num(d.normal_minima,.25):-2,serve=function(q){return !dir||q.dot(dir)>=min},
      T=[],area=0,cen=vec3(d.centro,[0,0,0]),tam=(Array.isArray(d.tamanho)?d.tamanho:[.3,.3,.3]).map(function(v){return Math.max(.001,num(v,.3))}),forma=String(d.forma||'esfera'),quer=limite(pede),sobe=vec3(p.pos,[0,0,0]);
    if(tam.length<2)tam.push(tam[0]);if(tam.length<3)tam.push(tam[0]);
    if(d.alvo!=null){
      var ia=acharAlvo(list||[],d.alvo),chave=ia<0?null:(base||[]).concat(ia).join('.'),alvos=parent.children.filter(function(o){return o.userData.pkey===chave});
      if(!alvos.length||list[ia]===p)throw new Error('distribuir: o alvo "'+d.alvo+'" tem que ser outra peça do mesmo grupo');
      alvos.forEach(function(al){al.updateMatrix();localMeshes(al).forEach(function(q){
        var mx=al.matrix.clone().multiply(q.mat),gp=q.m.geometry.attributes.position,ix=q.m.geometry.index,qt=ix?ix.count:gp.count,sg=mx.determinant()<0?-1:1;
        for(var i=0;i<qt;i+=3){
          var v=[0,1,2].map(function(k){return new THREE.Vector3().fromBufferAttribute(gp,ix?ix.getX(i+k):i+k).applyMatrix4(mx)}),nm=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).multiplyScalar(sg),a=nm.length()/2;
          if(a>1e-12&&serve(nm.normalize())){area+=a;T.push({v:v,n:nm,ate:area})}
        }
      })});
    }else if(['esfera','caixa','cilindro','plano'].indexOf(forma)<0)throw new Error('distribuir: "forma" tem que ser esfera, caixa, cilindro ou plano');
    var amostra=function(){
      var ps,nm;
      if(d.alvo!=null){var r=R()*area,a=0,b=T.length-1;while(a<b){var m=a+b>>1;if(T[m].ate<r)a=m+1;else b=m}
        var q=T[a],u=Math.sqrt(R()),w=R();return {pos:q.v[0].clone().multiplyScalar(1-u).addScaledVector(q.v[1],u*(1-w)).addScaledVector(q.v[2],u*w).sub(sobe),nor:q.n}}
      if(forma==='plano'){ps=new THREE.Vector3((R()-.5)*tam[0],0,(R()-.5)*tam[1]);nm=new THREE.Vector3(0,1,0)}
      else if(forma==='caixa'){
        var F=[0,1,2].map(function(k){return tam[(k+1)%3]*tam[(k+2)%3]}),rr=R()*(F[0]+F[1]+F[2]),k=rr<F[0]?0:rr<F[0]+F[1]?1:2,s=R()<.5?-1:1;
        ps=new THREE.Vector3((R()-.5)*tam[0],(R()-.5)*tam[1],(R()-.5)*tam[2]);ps.setComponent(k,s*tam[k]/2);nm=new THREE.Vector3();nm.setComponent(k,s);
      }else if(forma==='cilindro'){
        var an=R()*Math.PI*2,rc=tam[0],h=tam[1];
        if(R()<h/(h+rc)){ps=new THREE.Vector3(Math.cos(an)*rc,(R()-.5)*h,Math.sin(an)*rc);nm=new THREE.Vector3(Math.cos(an),0,Math.sin(an))}
        else{var y=R()<.5?-1:1,rd=rc*Math.sqrt(R());ps=new THREE.Vector3(Math.cos(an)*rd,y*h/2,Math.sin(an)*rd);nm=new THREE.Vector3(0,y,0)}
      }else{
        var th=R()*Math.PI*2,cy=2*R()-1,sy=Math.sqrt(1-cy*cy),e=new THREE.Vector3(sy*Math.cos(th),cy,sy*Math.sin(th));
        ps=new THREE.Vector3(e.x*tam[0],e.y*tam[1],e.z*tam[2]);nm=new THREE.Vector3(e.x/tam[0],e.y/tam[1],e.z/tam[2]).normalize();
      }
      return {pos:ps.add(cen),nor:nm};
    };
    for(var tr=0;out.length<quer&&tr<quer*60&&(d.alvo==null||T.length);tr++){
      var z=amostra();if(!serve(z.nor))continue;
      poe(z.pos.addScaledVector(z.nor,num(d.afastamento,0)),quer>1?out.length/(quer-1):0,d.orientar==='manter'?null:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),z.nor));
    }
    if(out.length<quer)warns.push(quem+': só couberam '+out.length+' de '+quer+' cópias nesse lado da superfície.');
  }else throw new Error('distribuir: "em" tem que ser "curva", "superficie" ou "grade"');
  return out;
}
function basisFor(n){
  var u=Math.abs(n.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0).cross(n).normalize();
  return {u:u,v:new THREE.Vector3().crossVectors(n,u)};
}
function vec3(a,d){return Array.isArray(a)&&a.length>=3&&a.every(function(x){return isFinite(Number(x))})?new THREE.Vector3(Number(a[0]),Number(a[1]),Number(a[2])):new THREE.Vector3(d[0],d[1],d[2])}
function extrudeGeo(o,n,u,forma,h,lados){
  n=n.clone().normalize();
  var v=new THREE.Vector3().crossVectors(n,u).normalize();u=new THREE.Vector3().crossVectors(v,n).normalize();
  var sh=new THREE.Shape(),f=forma||{};
  if(f.tipo==='circulo'){sh.absarc(0,0,Math.max(.002,num(f.r,.05)),0,Math.PI*2,false)}
  else{var w=Math.max(.002,num(f.w,.1))/2,hh=Math.max(.002,num(f.h,.1))/2;sh.moveTo(-w,-hh);sh.lineTo(w,-hh);sh.lineTo(w,hh);sh.lineTo(-w,hh);sh.closePath()}
  var d=Math.max(.002,Math.abs(h));
  var g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false,steps:1,curveSegments:Math.max(8,lados)});
  if(h<0)g.translate(0,0,-d);
  var m=new THREE.Matrix4().makeBasis(u,v,n);m.setPosition(o);
  g.applyMatrix4(m);
  return g;
}
function makeExtrusion(p,mk,lados){
  var pl=p.plano||{},n=vec3(pl.normal,[0,1,0]).normalize(),b=basisFor(n);
  var u=vec3(pl.u,[b.u.x,b.u.y,b.u.z]);
  return new THREE.Mesh(extrudeGeo(vec3(pl.origem,[0,0,0]),n,u,p.forma,num(p.altura,.05),lados),getMat(mk));
}
/* Peça desenhada antiga guardava o lugar em plano.origem e ficava com pos zero: as setas e o giro saíam na origem do pai.
   Aqui o centro do volume vai pro pos, sem mover nada na tela. Quem tem animação fica como está (o movimento usa o pivô antigo), e travada também. */
function centrarExtrusoes(spec){
  var fixas=[],n=0,r5=function(v){return Math.round(v*1e5)/1e5},an=spec.animacoes||{};
  Object.keys(an).forEach(function(k){(Array.isArray(an[k])?an[k]:[]).forEach(function(m){try{fixas.push(findPart(spec,m.alvo).n)}catch(e){}})});
  (function anda(l){(Array.isArray(l)?l:[]).forEach(function(p){
    if(!p||typeof p!=='object'||p.travado)return;
    if(p.tipo==='grupo'){anda(p.partes);return}
    if(p.tipo!=='extrusao'||p.distribuir||p.cortar||p.intersectar||fixas.indexOf(p)>=0)return;
    var pl=p.plano||{},nm=vec3(pl.normal,[0,1,0]).normalize(),h=num(p.altura,.05),meio=nm.multiplyScalar((h<0?-1:1)*Math.max(.002,Math.abs(h))/2),c=vec3(pl.origem,[0,0,0]).add(meio);
    if(c.length()<2e-4)return;
    var es=p.escala,e=Array.isArray(es)?es.map(function(v){return num(v,1)||1}):[num(es,1)||1,num(es,1)||1,num(es,1)||1],rt=arr3(p.rot,0),pos=arr3(p.pos,0);
    c.set(c.x*e[0],c.y*(e[1]||1),c.z*(e[2]||1)).applyEuler(new THREE.Euler(rad(rt[0]),rad(rt[1]),rad(rt[2])));
    p.pos=[r5(pos[0]+c.x),r5(pos[1]+c.y),r5(pos[2]+c.z)];p.plano=Object.assign({},pl,{origem:[r5(-meio.x),r5(-meio.y),r5(-meio.z)]});n++;
  })})(spec.partes);
  return n;
}
/* Hierarquia: tipo "grupo" tem "partes" (filhos) e transformação própria (pos/rot/escala); filhos usam coordenadas locais do grupo.
   Todo nó leva userData.idx = índice da peça de nível raiz, então clicar em qualquer filho seleciona o grupo inteiro. */
var MAXNOS=600,MAXPROF=6,MAXMALHAS=4000,MAXTRI=500000,TIPOS='caixa cilindro cone esfera toro folhagem organico massa humano curva cinta decalque tronco folha folhas rocha contorno grupo afunilada almofada moldura engrenagem rachada lamina aneis malha varredura grade tela led vidro extrusao pano'.split(' ');
function buildList(list,parent,ctx,top,base){
  list=Array.isArray(list)?list:[];
  ordemAlvo(list).forEach(function(k){
    var p=list[k],idx=ctx.n++,ti=top==null?k:top,pth=(base||[]).concat(k);
    try{
      if(!p||typeof p!=='object')throw new Error('item inválido');
      if(idx>=MAXNOS)throw new Error('limite de '+MAXNOS+' nós atingido');
      var t=String(p.tipo||'caixa'),grupo=t==='grupo',sz=(Array.isArray(p.tamanho)?p.tamanho:[]).map(Number);
      if(TIPOS.indexOf(t)<0)ctx.warns.push('Parte '+(idx+1)+(p.nome?' ("'+p.nome+'")':'')+': não conheço o tipo "'+t+'", virou caixa. Se ele existe no guia, recarrega a página: ela está numa versão antiga.');
      var dim=function(i,d){return isFinite(sz[i])&&sz[i]>0?sz[i]:d};
      var lados=Math.max(6,Math.min(32,Math.round(num(p.lados,12))));
      var fac=p.facetado!=null?p.facetado:ctx.fac,ff=facetForce(fac),vc=p.variar_cor!=null?p.variar_cor:ctx.vc,vf=vc===true?.35:clamp01(num(vc,0)),mn=p.manchas!=null?p.manchas:ctx.mn,mo=mn&&typeof mn==='object'?mn:{forca:mn},mf=mn===true?.3:clamp01(num(mo.forca===true?.3:mo.forca,0));
      var ch=Math.max(0,num(p.chanfro,ff!=null&&t==='caixa'?0:.008));/* facetado pede quina viva */
      var mref=p.material!=null?p.material:ctx.mat;
      var mk=grupo?null:matKey(mref,idx,ctx.warns);
      if(t==='rachada'&&typeof p.miolo==='string'&&p.miolo.charAt(0)!=='#'&&!MATDEF[p.miolo])ctx.warns.push('Parte '+(idx+1)+': miolo "'+p.miolo+'" não existe, usei lava.');
      var rp=p.repetir||{},lugares=placements(p,parent,idx,ctx.warns,list,base),rep=lugares?lugares.length:Number(rp.n)>1?Math.min(40,Math.round(rp.n)):1;
      var passo=(Array.isArray(rp.passo)?rp.passo:[0,0,0]).map(Number);
      var pos=(Array.isArray(p.pos)?p.pos:[0,0,0]).map(Number);
      var rot=(Array.isArray(p.rot)?p.rot:[0,0,0]).map(Number);
      for(var i=0;i<rep;i++){
        var o;
        if(ctx.malhas>=MAXMALHAS||ctx.tri>=MAXTRI){
          if(!ctx.cheio)ctx.warns.push('O modelo passou de '+(ctx.tri>=MAXTRI?MAXTRI.toLocaleString('pt-BR')+' triângulos':MAXMALHAS.toLocaleString('pt-BR')+' malhas')+' em "'+(p.nome||t)+'": parei de criar cópias. Diminui o "n" do "distribuir", o "repetir" ou aumenta o cubinho.');
          ctx.cheio=true;break;
        }
        if(grupo){
          if(ctx.prof>=MAXPROF)throw new Error('grupos aninhados demais (máx. '+MAXPROF+')');
          o=new THREE.Group();var old=ctx.mat,oldF=ctx.fac,oldV=ctx.vc,oldM=ctx.mn;ctx.mat=mref;ctx.fac=fac;ctx.vc=vc;ctx.mn=mn;ctx.prof++;
          try{buildList(p.partes,o,ctx,ti,pth)}finally{ctx.prof--;ctx.mat=old;ctx.fac=oldF;ctx.vc=oldV;ctx.mn=oldM}
        }else o=t==='pano'?pano(p,mk,alvosDe(p.sobre,list,parent,base,p,ctx.warns,i),0,i?[]:ctx.warns):t==='extrusao'?makeExtrusion(p,mk,lados):t==='humano'?humano(p,mk,idx,i?[]:ctx.warns):t==='rachada'?makeCracked(p,mk,p.miolo==null||typeof p.miolo==='string'&&p.miolo.charAt(0)!=='#'&&!MATDEF[p.miolo]?'lava':matKey(p.miolo,idx+'m',ctx.warns),p.semente!=null?num(p.semente,1):idx*1.731+13):makePart(t,dim,lados,ch,mk,p.borda==='redonda',p.semente!=null?num(p.semente,1)+i*.417:idx*1.731+i*.417+13,t==='organico'&&ff!=null&&!p.facetado&&p.facetado!==false?Object.assign({},p,{facetado:true}):p);
        var sem=(p.semente!=null?num(p.semente,1):idx*1.731+13)+i*.417,txm=!grupo&&!SEMFACE_COR[t]&&mk&&MATDEF[mk]&&MATDEF[mk].tx,modo=ENROLA[t]||'plano',msz=num(mo.tamanho,0),pel=!grupo&&p.pelo&&!SEMFACE_COR[t]&&!p.voxelizar?lerPelo(p):null;
        if(pel&&!txm&&mk)txm={tipo:'pelo',img:false,escala:TEXTURAS.pelo.escala,forca:1,giro:false,semente:91,auto:false,relevo:.5};
        if(txm&&txm.tipo==='pelo')modo={pelo:pel||lerPelo({pelo:true})};
        if(!grupo)o.traverse(function(m){
          if(!m.isMesh)return;
          if(!SEMFACE_COR[t]&&!m.material.transparent&&!(t==='humano'&&m.material.map)&&(txm?m.material.name===mk:mf>0)){
            if(mf>0&&!(msz>0)){m.geometry.computeBoundingBox();var bs=m.geometry.boundingBox.getSize(new THREE.Vector3());msz=Math.max(bs.x,bs.y,bs.z)/4}
            encaixar(m,txm?txm.escala:Math.max(.002,msz)*8,sem,modo,txm&&txm.auto);
          }else if(mk!=='_corte')m.geometry.deleteAttribute('uvm');
          if(mk==='_corte')m.userData.modo=modo;
        });
        if(p.cortar||p.intersectar||p.unir&&grupo){
          var quem='"'+(p.nome||t)+'"',c1=!i;
          o=operar(o,p,function(l){var G=new THREE.Group(),sub={n:ctx.n,prof:ctx.prof+1,mat:'_corte',fac:null,vc:null,mn:null,malhas:ctx.malhas,tri:ctx.tri,warns:c1?ctx.warns:[]};buildList(l,G,sub,ti,pth.concat('corte'));ctx.n=sub.n;return G},
            function(a){if(a==null){if(!ctx.semSolido)ctx.warns.push('Cortes e uniões ainda não carregaram: o modelo aparece sem eles.');ctx.semSolido=true}else if(c1)ctx.warns.push(quem+': '+a)});
          if(!o){ctx.warns.push(quem+': o corte apagou a peça inteira.');break}
        }
        if(p.deformar)deformObject(o,p.deformar,(p.semente!=null?num(p.semente,1):idx*1.731+13)+i*.417);
        if(p.voxelizar){var vx=voxelObject(o,p.voxelizar);if(vx&&!i)ctx.warns.push('"'+(p.nome||t)+'": cubinho pequeno demais pro tamanho da peça, usei '+(+vx.toPrecision(2)).toString().replace('.',',')+' m.')}
        if(!grupo)o.traverse(function(m){if(m.isMesh){ctx.malhas++;ctx.tri+=(m.geometry.index||m.geometry.attributes.position).count/3}});
        if(!grupo&&ff!=null&&!p.voxelizar&&!SEMFACE[t])o.traverse(function(m){if(m.isMesh){var g0=m.geometry;m.geometry=facetGeo(g0,SEMDESVIO[t]?0:ff,(p.semente!=null?num(p.semente,1):idx*1.731+13)+i*.417);g0.dispose()}});
        if(txm)o.traverse(function(m){if(m.isMesh&&!m.material.transparent&&m.material.name===mk)try{textureMesh(m,txm,mf,msz,sem,modo)}catch(e){ctx.warns.push('Material "'+mk+'": textura ignorada ('+e.message+').')}});
        else if(!grupo&&mf>0&&!SEMFACE_COR[t])o.traverse(function(m){if(m.isMesh&&!m.material.transparent&&!m.material.map)stainMesh(m,mf,msz,sem,modo)});
        else if(!grupo&&vf>0&&!SEMFACE_COR[t])o.traverse(function(m){if(m.isMesh&&!m.material.transparent)tintMesh(m,vf,(p.semente!=null?num(p.semente,1):idx*1.731+13)+i*.417)});
        var pin=!grupo&&p.pintura&&!SEMFACE_COR[t]?lerPintura(p,i?[]:ctx.warns):null;if(o.userData.cora)pin=o.userData.cora.concat(pin||[]);if(pin)o.traverse(function(m){if(m.isMesh&&!m.material.transparent&&(t!=='humano'||m.name==='corpo'||m.name==='rosto'))m.userData.pintura=pin});
        if(t==='humano')o.traverse(function(m){var d=m.isMesh&&m.name!=='corpo'&&MATDEF[m.material.name];if(d&&d.tx&&!m.material.map){encaixar(m,d.tx.escala,sem,'plano',false);textureMesh(m,d.tx,0,0,sem,'plano')}});
        if(pel)o.traverse(function(m){if(m.isMesh&&!m.material.transparent&&m.material.name===mk)m.userData.pelo=pel});
        var tuf=!grupo&&p.tufos&&!SEMFACE_COR[t]&&!p.voxelizar?lerTufos(p):null;if(tuf)o.traverse(function(m){if(m.isMesh&&!m.material.transparent&&m.material.name===mk)m.userData.tufosDe=tuf});
        if(o.userData.aberta&&!i)ctx.warns.push('Parte '+(idx+1)+(p.nome?' ("'+p.nome+'")':'')+': a malha tem buraco, confere se alguma face ficou faltando.');
        o.userData.idx=ti;o.userData.pkey=pth.join('.');o.userData.rep=i;
        o.name=slug(p.nome||(t+'_'+(idx+1)))+(rep>1?'_'+(i+1):'');
        var lug=lugares&&lugares[i];if(lug)o.userData.lug={p:lug.pos.toArray(),q:lug.quat.toArray(),e:lug.escala};/* a página tira isto ao gravar a posição */
        o.position.set((pos[0]||0)+(lug?lug.pos.x:i*(passo[0]||0)),(pos[1]||0)+(lug?lug.pos.y:i*(passo[1]||0)),(pos[2]||0)+(lug?lug.pos.z:i*(passo[2]||0)));
        o.rotation.set(rad(rot[0]),rad(rot[1]),rad(rot[2]));
        if(lug)o.quaternion.premultiply(lug.quat);
        var es=p.escala,fe=lug?lug.escala:1;
        if(Array.isArray(es))o.scale.set((num(es[0],1)||1)*fe,(num(es[1],1)||1)*fe,(num(es[2],1)||1)*fe);else o.scale.setScalar((es!=null?num(es,1)||1:1)*fe);
        if(o.geometry&&o.geometry.userData&&o.geometry.userData.aviso&&!i)ctx.warns.push('Parte '+(k+1)+(p.nome?' ("'+p.nome+'")':'')+': '+o.geometry.userData.aviso);
        parent.add(o);
        if(p.espelhar!=null){
          if(!/^[xyz]$/.test(p.espelhar))throw new Error('"espelhar" tem que ser "x", "y" ou "z"');
          parent.add(mirrorCopy(o,p.espelhar));
        }
      }
    }catch(e){ctx.warns.push((top==null?'Parte ':'Subparte ')+(top==null?k+1:k+1)+(p&&p.nome?' ("'+p.nome+'")':'')+' ignorada: '+(e&&e.message||e))}
  });
}
/* ---------- sombra nos cantos: escurece onde uma peça encosta na outra, dentro de furo e perto do chão ---------- */
/* O modelo vira uma grade de "tem coisa aqui", e cada vértice olha 13 direções pra ver quanto do céu está tampado. Sai na cor do vértice,
   então vai no GLB. Face grande é dividida só onde a sombra muda. A conta é da pose parada: peça animada leva a sombra junto. */
function sombrear(root,forca){
  forca=clamp01(forca);if(!forca)return 0;
  root.updateMatrixWorld(true);var L=[],box=new THREE.Box3(),tris=0;
  root.traverse(function(o){if(!o.isMesh||o.material.transparent||!o.geometry.attributes.position.count)return;var b=new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrixWorld);box.union(b);L.push(o)});
  if(!L.length)return 0;
  var S=box.getSize(new THREE.Vector3()),vs=Math.max(S.x,S.y,S.z)/84,M=5,chao=box.min.y,O=[box.min.x-M*vs,box.min.y-M*vs,box.min.z-M*vs],D=[S.x,S.y,S.z].map(function(v){return Math.ceil(v/vs)+2*M+1}),X=D[0],XY=D[0]*D[1],G=new Float32Array(XY*D[2]);
  /* quanto de cada cubinho é tampado: soma da área que passa por ele */
  var a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),e1=new THREE.Vector3(),e2=new THREE.Vector3();
  L.forEach(function(o){
    var p=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:p.count;tris+=n/3;
    for(var i=0;i<n;i+=3){
      a.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld);b.fromBufferAttribute(p,ix?ix.getX(i+1):i+1).applyMatrix4(o.matrixWorld);c.fromBufferAttribute(p,ix?ix.getX(i+2):i+2).applyMatrix4(o.matrixWorld);
      e1.subVectors(b,a);e2.subVectors(c,a);var ar=a.clone().copy(e1).cross(e2).length()/2,q=Math.max(1,Math.min(200,Math.ceil(Math.sqrt(ar*2)/(vs*.6)),Math.ceil(Math.max(e1.length(),e2.length(),e1.distanceTo(e2))/(vs*.9)))),pe=ar/(q*q)/(vs*vs);
      a.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld);
      for(var r=0;r<q;r++)for(var s=0;s<q-r;s++)for(var t=0;t<(s<q-r-1?2:1);t++){
        var u=(r+(t?.667:.333))/q,w=(s+(t?.667:.333))/q,x=(a.x+e1.x*u+e2.x*w-O[0])/vs|0,y=(a.y+e1.y*u+e2.y*w-O[1])/vs|0,z=(a.z+e1.z*u+e2.z*w-O[2])/vs|0;G[x+y*X+z*XY]+=pe;
      }
    }
  });
  for(var i=0;i<G.length;i++)if(G[i]>1)G[i]=1;
  /* versões de cubinho maior, pros passos distantes */
  var NV=[{g:G,d:D,v:vs}];for(var q0=0;q0<2;q0++){var de=NV[q0],d2=de.d.map(function(v){return Math.ceil(v/2)+1}),H=new Float32Array(d2[0]*d2[1]*d2[2]);
    for(var z0=0;z0<de.d[2];z0++)for(var y0=0;y0<de.d[1];y0++)for(var x0=0;x0<de.d[0];x0++){var w0=de.g[x0+y0*de.d[0]+z0*de.d[0]*de.d[1]];if(w0)H[(x0>>1)+(y0>>1)*d2[0]+(z0>>1)*d2[0]*d2[1]]+=w0/4}/* 4 = uma parede atravessando os 8 */
    for(i=0;i<H.length;i++)if(H[i]>1)H[i]=1;NV.push({g:H,d:d2,v:de.v*2})}
  function le(x,y,z,nv){/* média suave dos 8 vizinhos */
    var N=NV[nv],G=N.g,X=N.d[0],XY=X*N.d[1],v=N.v;x=(x-O[0])/v-.5;y=(y-O[1])/v-.5;z=(z-O[2])/v-.5;var i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);if(i<0||j<0||k<0||i>=X-1||j>=N.d[1]-1||k>=N.d[2]-1)return 0;
    x-=i;y-=j;z-=k;var o=i+j*X+k*XY,q=o+XY;return ((G[o]*(1-x)+G[o+1]*x)*(1-y)+(G[o+X]*(1-x)+G[o+X+1]*x)*y)*(1-z)+((G[q]*(1-x)+G[q+1]*x)*(1-y)+(G[q+X]*(1-x)+G[q+X+1]*x)*y)*z;
  }
  var DIR=[[0,0,1,1]];[[.5,.87,6,.87],[.88,.47,6,.47]].forEach(function(r,k){for(var i=0;i<r[2];i++){var g=(i+k*.5)*Math.PI*2/r[2];DIR.push([Math.cos(g)*r[0],Math.sin(g)*r[0],r[1],r[3]])}});
  var PASSO=[.9,2.2,4,6.5,10,15,21],NP=[0,0,0,1,1,2,2],CAI=PASSO.map(function(d){return 1-d/27}),tot=DIR.reduce(function(s,d){return s+d[3]},0);
  function luz(px,py,pz,nx,ny,nz){
    var ax=Math.abs(nx)<.7?1:0,ay=ax?0:1,tx=ay*nz,ty=-ax*nz,tz=ax*ny-ay*nx,l=1/(Math.sqrt(tx*tx+ty*ty+tz*tz)||1);tx*=l;ty*=l;tz*=l;var bx=ny*tz-nz*ty,by=nz*tx-nx*tz,bz=nx*ty-ny*tx,sm=0;
    px+=nx*vs*1.35;py+=ny*vs*1.35;pz+=nz*vs*1.35;
    for(var i=0;i<DIR.length;i++){
      var d=DIR[i],x=tx*d[0]+bx*d[1]+nx*d[2],y=ty*d[0]+by*d[1]+ny*d[2],z=tz*d[0]+bz*d[1]+nz*d[2],passa=1;
      for(var k=0;k<PASSO.length&&passa>.05;k++){var h=PASSO[k]*vs,oc=le(px+x*h,py+y*h,pz+z*h,NP[k]);if(py+y*h<chao)oc=Math.max(oc,.7);passa*=1-Math.min(1,oc*1.5)*CAI[k]}
      sm+=passa*d[3];
    }
    return 1-forca*Math.pow(1-Math.min(1,sm/tot*1.06),.72);
  }
  /* cada malha: vértices soltos + sombra. As arestas são reconhecidas pela posição no modelo todo: se um lado divide, o vizinho divide igual, mesmo em outra malha */
  var id={},c0=0,querem;
  var sobra=Math.round(Math.max(tris*.25,Math.min(2600,tris*1.5))+200),extra=0,W=L.map(function(o){
    var g=o.geometry,ks=Object.keys(g.attributes).filter(function(k){return k!=='color'}),n=g.attributes.position.count,m={o:o,ks:ks,z:ks.map(function(k){return g.attributes[k].itemSize}),A:ks.map(function(k){return Array.prototype.slice.call(g.attributes[k].array)}),T:g.index?Array.prototype.slice.call(g.index.array):Array.from({length:n},function(_,i){return i}),S:[],W:[],K:[],nm:new THREE.Matrix3().getNormalMatrix(o.matrixWorld)};
    m.ip=ks.indexOf('position');m.in=ks.indexOf('normal');
    m.mais=function(i){var P=m.A[m.ip],N=m.A[m.in],k;a.set(P[i*3],P[i*3+1],P[i*3+2]).applyMatrix4(o.matrixWorld);b.set(N[i*3],N[i*3+1],N[i*3+2]).applyMatrix3(m.nm).normalize();m.W[i]=[a.x,a.y,a.z,b.x,b.y,b.z];m.S[i]=luz(a.x,a.y,a.z,b.x,b.y,b.z);k=Math.round(a.x*2e4)+','+Math.round(a.y*2e4)+','+Math.round(a.z*2e4);m.K[i]=id[k]=id[k]||++c0};
    for(var i=0;i<n;i++)m.mais(i);return m;
  });
  for(var nivel=0;nivel<5&&extra<sobra;nivel++){
    var quer=[],ja={};querem={};
    W.forEach(function(m){
      for(var i=0;i<m.T.length;i+=3)for(var j=0;j<3;j++){
        var p=m.T[i+j],q=m.T[i+(j+1)%3],A=m.W[p],B=m.W[q],l=Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);if(l<vs*2.5||m.K[p]===m.K[q])continue;
        var nx=A[3]+B[3],ny=A[4]+B[4],nz=A[5]+B[5],nl=1/(Math.hypot(nx,ny,nz)||1);nx*=nl;ny*=nl;nz*=nl;var er=0;
        [.5,.25,.75].forEach(function(t){if(t!==.5&&l<vs*8)return;er=Math.max(er,Math.abs(luz(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t,nx,ny,nz)-(m.S[p]+(m.S[q]-m.S[p])*t)))});
        if(er<.08)continue;var k=Math.min(m.K[p],m.K[q])+'_'+Math.max(m.K[p],m.K[q]);if(ja[k]){ja[k].n++;ja[k].e=Math.max(ja[k].e,er)}else quer.push(ja[k]={k:k,e:er*Math.sqrt(l/vs),n:1});
      }
    });
    if(!quer.length)break;quer.sort(function(x,y){return y.e-x.e});
    for(i=0;i<quer.length&&extra<sobra;i++){querem[quer[i].k]=1;extra+=2}
    W.forEach(function(m){
      var T=[],novo={},tem=false;
      function meio(p,q){var k=p<q?p+'_'+q:q+'_'+p;if(novo[k]!=null)return novo[k];var i=m.S.length;m.A.forEach(function(A,c){var z=m.z[c],s=c===m.in?0:1;for(var h=0;h<z;h++)A.push((A[p*z+h]+A[q*z+h])/2);if(!s){var l=Math.hypot(A[i*3],A[i*3+1],A[i*3+2])||1;for(h=0;h<3;h++)A[i*3+h]/=l}});m.mais(i);return novo[k]=i}
      for(var i=0;i<m.T.length;i+=3){
        var t=[m.T[i],m.T[i+1],m.T[i+2]],f=[0,1,2].map(function(j){var p=m.K[t[j]],q=m.K[t[(j+1)%3]];return !!querem[Math.min(p,q)+'_'+Math.max(p,q)]}),n=f[0]+f[1]+f[2];
        if(!n){T.push(t[0],t[1],t[2]);continue}
        tem=true;
        /* gira até a primeira aresta dividida ser a 0 (e, com duas, a inteira ser a 2) */
        while(!(f[0]&&(n===1||n===3||f[1]))){t.push(t.shift());f.push(f.shift())}
        var A=t[0],B=t[1],C=t[2],ab=meio(A,B);if(n===1){T.push(A,ab,C,ab,B,C);continue}
        var bc=meio(B,C);if(n===2){T.push(ab,B,bc,A,ab,bc,A,bc,C);continue}
        var ca=meio(C,A);T.push(A,ab,ca,ab,B,bc,ca,bc,C,ab,bc,ca);
      }
      if(tem){m.T=T;m.mudou=true}
    });
  }
  /* alisa entre vizinhos bem próximos: tira o tremido da grade sem borrar o canto */
  W.forEach(function(m){
    for(var v=0;v<2;v++){var n=m.S.length,s=Float32Array.from(m.S),p=new Float32Array(n).fill(1);
      for(var i=0;i<m.T.length;i+=3)for(var j=0;j<3;j++){var x=m.T[i+j],y=m.T[i+(j+1)%3],A=m.W[x],B=m.W[y];if(A[3]*B[3]+A[4]*B[4]+A[5]*B[5]<.8)continue;var l=Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])/vs,w=l<5?.5*(1-l/5):0;if(w){s[x]+=m.S[y]*w;s[y]+=m.S[x]*w;p[x]+=w;p[y]+=w}}
      for(i=0;i<n;i++)m.S[i]=s[i]/p[i]}
    /* mesmo ponto e mesma direção = mesma sombra, senão aparece risco na emenda da textura */
    var g={};m.S.forEach(function(_,i){var A=m.W[i],k=m.K[i]+'|'+Math.round(A[3]*20)+','+Math.round(A[4]*20)+','+Math.round(A[5]*20);(g[k]=g[k]||[]).push(i)});
    Object.keys(g).forEach(function(k){var l=g[k];if(l.length<2)return;var t=l.reduce(function(a,i){return a+m.S[i]},0)/l.length;l.forEach(function(i){m.S[i]=t})});
  });
  var pos=0;
  W.forEach(function(m){
    var o=m.o,g=o.geometry,C=new Uint8Array(m.S.length*4);pos+=m.T.length/3;
    m.S.forEach(function(s,i){var v=Math.round(255*Math.max(.2,s));C[i*4]=C[i*4+1]=C[i*4+2]=v;C[i*4+3]=255});
    if(m.mudou){var h=new THREE.BufferGeometry();h.userData=g.userData;m.ks.forEach(function(k,c){h.setAttribute(k,new THREE.Float32BufferAttribute(m.A[c],m.z[c]))});h.setIndex(m.T);g.dispose();o.geometry=g=h}
    g.setAttribute('color',new THREE.BufferAttribute(C,4,true));
    var mt=o.material,id=mt.name+'~sombra'+mt.uuid;if(!MATS[id]){MATS[id]=mt.clone();MATS[id].name=mt.name;MATS[id].userData=mt.userData;MATS[id].vertexColors=true}o.material=MATS[id];
  });
  return pos-tris;
}
function buildSpec(spec){
  var root=new THREE.Group(),ctx={n:0,prof:0,mat:null,fac:spec.facetado,vc:spec.variar_cor,mn:spec.manchas,malhas:0,tri:0,warns:[]};
  root.name=slug(spec.nome||'maquina');
  buildList(spec.partes,root,ctx,null,[]);
  var b=new THREE.Box3().setFromObject(root);
  if(!b.isEmpty()&&Math.abs(b.min.y)>.002){root.position.y=-b.min.y;ctx.warns.push('Subi o modelo '+f2(-b.min.y)+' m pra apoiar no chão (y=0).')}
  var so=spec.sombra==null||spec.sombra===true?.8:num(spec.sombra,0);if(so>0)root.userData.trisSombra=sombrear(root,so);
  pintar(root);plantarPelo(root,ctx.warns);plantarTufos(root,ctx.warns);
  root.userData.built=true;
  return {root:root,warns:ctx.warns};
}


function countTris(o){var t=0;o.traverse(function(m){if(m.isMesh&&m.geometry){var g=m.geometry;t+=g.index?g.index.count/3:g.attributes.position.count/3}});return Math.round(t)}

/* ---------- spec: nomes, endereços e correção por diferença ---------- */
function pathKey(p){return p.join('.')}
function nodeRef(spec,path){
  var list=spec&&spec.partes,n=null,par=null;
  for(var i=0;i<path.length;i++){if(!Array.isArray(list)||!list[path[i]])return null;par=list;n=list[path[i]];list=n.partes}
  return {n:n,list:par,i:path[path.length-1]};
}
/* Caminho (índices) e endereço (nomes) de uma peça, achada por identidade */
function pathOf(spec,n){
  var r=null;(function walk(l,p){(l||[]).some(function(q,i){var c=p.concat(i);if(q===n){r=c;return true}if(q)walk(q.partes,c);return !!r})})(spec.partes,[]);return r;
}
function nodesOn(spec,path){var l=spec.partes;return (path||[]).map(function(i){var n=l&&l[i];l=n&&n.partes;return n})}
function addrOf(spec,n){var p=pathOf(spec,n);return p&&nodesOn(spec,p).map(function(q){return q.nome}).join('/')}
function pathLocked(spec,path){return nodesOn(spec,path).some(function(n){return n&&n.travado})}
function hasLocked(n){return !!n.travado||(n.partes||[]).some(function(q){return q&&hasLocked(q)})}
function arr3(a,d){return [0,1,2].map(function(i){return Array.isArray(a)?num(a[i],d):d})}
/* Uma peça por linha: dá pra ler e gasta menos da metade do texto indentado. */
function fmtSpec(spec){
  var out=Object.keys(spec).filter(function(k){return k!=='partes'&&spec[k]!==undefined}).map(function(k){return JSON.stringify(k)+':'+JSON.stringify(spec[k])});
  out.push('"partes":['+(spec.partes.length?'\n '+spec.partes.map(function(p){return JSON.stringify(p)}).join(',\n ')+'\n':'')+']');
  return '{'+out.join(',\n')+'}';
}
/* Nome é o endereço da peça na correção: todo irmão precisa de um nome só dele, sem "/". */
function ensureNames(list){
  var used={};
  (list||[]).forEach(function(p){
    if(!p||typeof p!=='object')return;
    var b=String(p.nome||p.tipo||'peca').replace(/\//g,'_'),n=b,i=2;
    while(used['$'+n])n=b+'_'+(i++);
    used['$'+n]=1;if(p.nome!==n)p.nome=n;
    if(Array.isArray(p.partes))ensureNames(p.partes);
  });
}
/* Acha "grupo/filho"; nome solto também vale se só existir um no modelo inteiro. */
function findPart(spec,addr){
  var seg=String(addr).split('/'),list=spec.partes,hit=null;
  for(var i=0;i<seg.length;i++){
    var k=(list||[]).findIndex(function(p){return p&&p.nome===seg[i]});
    if(k<0){hit=null;break}
    hit={n:list[k],list:list};list=list[k].partes;
  }
  if(hit)return hit;
  if(seg.length>1)throw new Error('"'+addr+'" não existe');
  var all=[];(function walk(l){(l||[]).forEach(function(p){if(!p)return;if(p.nome===addr)all.push({n:p,list:l});walk(p.partes)})})(spec.partes);
  if(all.length===1)return all[0];
  throw new Error('"'+addr+'" '+(all.length?'existe em mais de um grupo, precisa do caminho':'não existe'));
}
/* Campos da raiz que valem pro modelo inteiro e podem vir numa correção */
var RAIZ=['facetado','variar_cor','manchas','orcamento_triangulos','sombra'];
function raizOk(k,v){return typeof v==='number'||k!=='orcamento_triangulos'&&typeof v==='boolean'||k==='manchas'&&!!v&&typeof v==='object'}
function isPatch(d){return !!d&&!Array.isArray(d.partes)&&(RAIZ.some(function(k){return raizOk(k,d[k])})||['mudar','remover','adicionar','materiais','animacoes'].some(function(k){return d[k]&&typeof d[k]==='object'}))}
/* Guarda quem cada movimento anima; depois da edição, acerta o endereço (renomeou, mudou de grupo) ou tira o movimento */
function trackAnim(spec){
  var L=[];
  Object.keys(spec.animacoes||{}).forEach(function(k){var l=spec.animacoes[k];if(Array.isArray(l))l.forEach(function(m){try{L.push([m,l,findPart(spec,m.alvo).n])}catch(e){}})});
  return function(){
    var gone=0;
    L.forEach(function(q){var a=addrOf(spec,q[2]),i=q[1].indexOf(q[0]);if(a)q[0].alvo=a;else if(i>=0){q[1].splice(i,1);gone++}});
    if(gone)log('Tirei '+gone+(gone===1?' movimento':' movimentos')+' de peça que saiu do modelo.','');
  };
}
/* Aplica só o que mudou numa cópia. Endereços são resolvidos antes de mexer, então a ordem não importa. */
function applyPatch(spec,d){
  var out=JSON.parse(JSON.stringify(spec)),warns=[],n=0,todo=[];
  ensureNames(out.partes);var keep=trackAnim(out);
  function plan(addr,fn){try{var t=findPart(out,addr);if(pathLocked(out,pathOf(out,t.n))){warns.push('"'+addr+'" está travada, não mexi.');return}todo.push(function(){fn(t)})}catch(e){warns.push('Correção ignorada: '+e.message+'.')}}
  var mu=d.mudar||{};
  Object.keys(mu).forEach(function(addr){
    var f=mu[addr];if(!f||typeof f!=='object'){warns.push('Correção ignorada: "'+addr+'" sem campos.');return}
    plan(addr,function(t){Object.keys(f).forEach(function(k){if(k==='travado')return;if(k==='partes'){warns.push('"'+addr+'": filhos se mudam pelo endereço deles, ignorei "partes".');return}if(f[k]===null)delete t.n[k];else t.n[k]=f[k]});n++});
  });
  (Array.isArray(d.adicionar)?d.adicionar:[]).forEach(function(a){
    var ps=a&&(Array.isArray(a.partes)?a.partes:a.tipo?[a]:null);
    if(!ps){warns.push('Correção ignorada: item de "adicionar" sem peças.');return}
    var put=function(list){ps.forEach(function(p){list.push(p);n++})};
    if(!a.em)todo.push(function(){put(out.partes)});
    else plan(a.em,function(t){if(t.n.tipo!=='grupo'){warns.push('Correção ignorada: "'+a.em+'" não é grupo.');return}t.n.partes=t.n.partes||[];put(t.n.partes)});
  });
  (Array.isArray(d.remover)?d.remover:[]).forEach(function(addr){plan(addr,function(t){if(hasLocked(t.n)){warns.push('"'+addr+'" tem peça travada dentro, não removi.');return}var i=t.list.indexOf(t.n);if(i>=0){t.list.splice(i,1);n++}})});
  todo.forEach(function(f){f()});ensureNames(out.partes);keep();
  RAIZ.forEach(function(k){if(raizOk(k,d[k])){out[k]=d[k];n++}});
  if(d.animacoes&&typeof d.animacoes==='object'){out.animacoes=Object.assign({},out.animacoes);Object.keys(d.animacoes).forEach(function(k){if(d.animacoes[k]===null)delete out.animacoes[k];else out.animacoes[k]=d.animacoes[k];n++})}
  if(d.materiais&&Object.keys(d.materiais).length){out.materiais=Object.assign({},out.materiais,d.materiais);n++}
  return {spec:out,n:n,warns:warns};
}

/* ---------- animação de peças ---------- */
/* spec.animacoes = {nome:[{alvo,faz,...}]}. Vira AnimationClip, então o que toca aqui é o mesmo que sai no GLB. */
var FAZ={girar:'Girar',balancar:'Balançar',deslizar:'Deslizar',pulsar:'Pulsar'};
/* Duração em que todos os ciclos fecham juntos, pra repetir sem tranco. Se não fechar, ajusta de leve a velocidade. */
function loopLen(ts){
  var mx=Math.max.apply(null,ts),best=mx,err=9;
  for(var k=1;k===1||k*mx<=30;k++){
    var e=Math.max.apply(null,ts.map(function(t){var r=k*mx/t;return Math.abs(r-Math.round(r))/r}));
    if(e<err-1e-6){err=e;best=k*mx}
    if(err<.002)break;
  }
  return best;
}
function reflectXf(p,q,ax){p[ax]*=-1;['x','y','z'].forEach(function(a){if(a!==ax)q[a]*=-1})}
function buildClips(spec,root,warns){
  var A=spec.animacoes;if(!A||typeof A!=='object')return [];
  return Object.keys(A).map(function(nome){
    var mv=[],per=[],fim=0,ida=false;
    (Array.isArray(A[nome])?A[nome]:[]).forEach(function(m,i){
      try{
        if(!m||!FAZ[m.faz])throw new Error('"faz" tem que ser girar, balancar, deslizar ou pulsar');
        var T=Math.max(.1,num(m.tempo,2)),x={m:m,key:pathKey(pathOf(spec,findPart(spec,m.alvo).n)),ida:m.modo==='ida'&&m.faz!=='girar',late:Math.max(0,num(m.atraso,0))};
        if(m.faz==='girar'){var v=num(m.voltas,1);if(!v)return;x.sig=v<0?-1:1;T/=Math.abs(v);T=Math.max(.05,T)}
        x.T=T;x.ax=/^[xyz]$/.test(m.eixo)?m.eixo:'y';
        if(x.ida){ida=true;fim=Math.max(fim,T+x.late)}else per.push(T);
        mv.push(x);
      }catch(e){warns.push('Animação "'+nome+'", movimento '+(i+1)+' ignorado: '+e.message+'.')}
    });
    var D=per.length?loopLen(per):0;
    if(fim>D)D=D?Math.ceil(fim/D-1e-6)*D:fim;
    if(!mv.length)return {nome:nome,clip:new THREE.AnimationClip(nome,0,[])};
    mv.forEach(function(x){if(!x.ida)x.T=D/Math.max(1,Math.round(D/x.T))});
    var tracks=[];
    root.traverse(function(o){
      var my=o.userData.pkey==null?[]:mv.filter(function(x){return x.key===o.userData.pkey});if(!my.length)return;
      var esp=(o.userData.esp||'').split('').filter(Boolean),odd=(o.userData.rep||0)%1000%2===1,p0=o.position.clone(),q0=o.quaternion.clone(),s0=o.scale.clone(),ts={0:0},use={};
      esp.forEach(function(a){reflectXf(p0,q0,a)});
      my.forEach(function(x){
        var f=x.m.faz,st=f==='girar'?x.T/8:x.T/16,t;use[f==='deslizar'?'position':f==='pulsar'?'scale':'quaternion']=1;
        if(x.ida){for(t=0;t<=12;t++)ts[(x.late+x.T*t/12).toFixed(4)]=1}else for(t=0;t<D-1e-4;t+=st)ts[t.toFixed(4)]=1;
      });
      ts[D.toFixed(4)]=1;
      var T=Object.keys(ts).map(Number).sort(function(a,b){return a-b}),V={position:[],quaternion:[],scale:[]};
      T.forEach(function(t){
        var p=p0.clone(),q=q0.clone(),sc=s0.clone();
        my.forEach(function(x){
          var m=x.m,u=(t-x.late)/x.T,c=Math.max(0,Math.min(1,u)),w=x.ida?c*c*(3-2*c):m.faz==='balancar'?Math.sin(u*Math.PI*2):(1-Math.cos(u*Math.PI*2))/2,sg=m.alternar&&odd?-1:1;
          var turn=function(a){q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(+(x.ax==='x'),+(x.ax==='y'),+(x.ax==='z')),a))};
          if(m.faz==='girar')turn(t/x.T*Math.PI*2*x.sig*sg);
          else if(m.faz==='balancar')turn(rad(num(m.graus,20))*w*sg);
          else if(m.faz==='deslizar')p.add(new THREE.Vector3().fromArray(arr3(m.ate,0)).multiplyScalar(w*sg));
          else sc.multiplyScalar(Math.max(.01,1+(num(m.escala,1.1)-1)*w));
        });
        esp.forEach(function(a){reflectXf(p,q,a)});
        V.position.push(p.x,p.y,p.z);V.quaternion.push(q.x,q.y,q.z,q.w);V.scale.push(sc.x,sc.y,sc.z);
      });
      /* uuid em vez de nome: cópias e grupos repetidos têm filhos com o mesmo nome */
      Object.keys(use).forEach(function(k){tracks.push(new (k==='quaternion'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack)(o.uuid+'.'+k,T,V[k]))});
    });
    /* o Godot liga a repetição sozinho quando o nome termina em "loop" */
    return {nome:nome,clip:new THREE.AnimationClip(nome+(ida?'':'-loop'),D,tracks)};
  });
}

/* ---------- exportar ---------- */
var CT=null;
function crc32(u){
  if(!CT){CT=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CT[n]=c>>>0}}
  var crc=0xFFFFFFFF;for(var i=0;i<u.length;i++)crc=CT[(crc^u[i])&255]^(crc>>>8);
  return (crc^0xFFFFFFFF)>>>0;
}
/* Nó FBX = [nome, props, filhos]. Prop = [tipo, valor]: I int32, L int64, D double, S texto, R bytes, i/d arrays. */
function fbxBytes(nodes){
  var buf=new Uint8Array(1<<16),dv=new DataView(buf.buffer),o=0,enc=new TextEncoder();
  function room(n){if(o+n<=buf.length)return;var b=new Uint8Array(Math.max(buf.length*2,o+n));b.set(buf);buf=b;dv=new DataView(b.buffer)}
  function u32(v){room(4);dv.setUint32(o,v,true);o+=4}
  function raw(b){room(b.length);buf.set(b,o);o+=b.length}
  function zeros(n){room(n);buf.fill(0,o,o+n);o+=n}
  function prop(p){
    var t=p[0],v=p[1],k;raw([t.charCodeAt(0)]);
    if(t==='I'){room(4);dv.setInt32(o,v,true);o+=4}
    else if(t==='L'){u32(v);u32(0)}/* ids são sempre pequenos e positivos */
    else if(t==='D'){room(8);dv.setFloat64(o,v,true);o+=8}
    else if(t==='S'||t==='R'){var b=t==='S'?enc.encode(v):v;u32(b.length);raw(b)}
    else if(t==='i'){u32(v.length);u32(0);u32(v.length*4);room(v.length*4);for(k=0;k<v.length;k++,o+=4)dv.setInt32(o,v[k],true)}
    else if(t==='d'){u32(v.length);u32(0);u32(v.length*8);room(v.length*8);for(k=0;k<v.length;k++,o+=8)dv.setFloat64(o,v[k],true)}
  }
  function node(n){
    var at=o,props=n[1]||[],kids=n[2];
    u32(0);u32(props.length);u32(0);var nm=enc.encode(n[0]);raw([nm.length]);raw(nm);
    var ps=o;props.forEach(prop);dv.setUint32(at+8,o-ps,true);
    if(kids){kids.forEach(node);zeros(13)}
    dv.setUint32(at,o,true);
  }
  raw(enc.encode('Kaydara FBX Binary  '));raw([0,0x1a,0]);u32(7400);
  nodes.forEach(node);zeros(13);
  raw([0xfa,0xbc,0xab,0x09,0xd0,0xc8,0xd4,0x66,0xb1,0x76,0xfb,0x83,0x1c,0xf7,0x26,0x7e]);zeros(4);
  zeros(16-o%16);u32(7400);zeros(120);
  raw([0xf8,0x5a,0x8c,0x6a,0xde,0xf5,0xd9,0x7e,0xec,0xe9,0x0c,0xe3,0x75,0x8f,0x29,0x0b]);
  return buf.slice(0,o);
}
function toFbx(root){
  root.updateMatrixWorld(true);
  /* FBX não tem campo oficial de metal/alfa. O leitor do Blender novo e do Godot (ufbx) só entende os do Blender
     quando o Creator diz que o arquivo segue essa convenção, que é a que usamos aqui. Não trocar esse texto. */
  var CREATOR='Blender (stable FBX IO) - 5.3.0 - 5.13.0';
  var id=1000,objs=[],conns=[],mats={},cnt={Model:0,Geometry:0,Material:0};
  var I=function(v){return ['I',v]},L=function(v){return ['L',v]},T=function(v){return ['S',v]};
  var cls=function(n,c){return T(String(n||'no')+'\u0000\u0001'+c)};
  var P=function(name,type,sub,flags,vals){return ['P',[T(name),T(type),T(sub),T(flags)].concat(vals)]};
  var pNum=function(n,v){return P(n,'Number','','A',[['D',v]])};
  var pCol=function(n,c){return P(n,'Color','','A',[['D',c.r],['D',c.g],['D',c.b]])};
  var pVec=function(n,x,y,z){return P(n,n,'','A',[['D',x],['D',y],['D',z]])};
  var pInt=function(n,v){return P(n,'int','Integer','',[I(v)])};
  var link=function(a,b){conns.push(['C',[T('OO'),L(a),L(b)]])};
  function material(m,pid){
    if(!m||!m.color)return false;
    if(!mats[m.uuid]){
      /* Cor em espaço linear, e as mesmas fórmulas de rugosidade/metal/alfa que o exportador do Blender usa. */
      var mid=mats[m.uuid]=id++,al=m.transparent?m.opacity:1,sh=Math.pow((1-(m.roughness==null?.5:m.roughness))*10,2),k=1-al;
      cnt.Material++;
      objs.push(['Material',[L(mid),cls(m.name,'Material'),T('')],[
        ['Version',[I(102)]],['ShadingModel',[T('Phong')]],['MultiLayer',[I(0)]],
        ['Properties70',[],[
          pCol('DiffuseColor',m.userData.corLisa||m.color),pNum('DiffuseFactor',1),
          pCol('EmissiveColor',m.userData.corFbx||m.emissive||{r:0,g:0,b:0}),pNum('EmissiveFactor',m.emissive&&m.emissive.getHex()?m.emissiveIntensity*(m.userData.brilho||1):0),
          pCol('TransparentColor',al<1&&al>0?m.color:{r:k,g:k,b:k}),pNum('TransparencyFactor',k),pNum('Opacity',al),
          pNum('Shininess',sh),pNum('ShininessExponent',sh),pCol('ReflectionColor',m.userData.corLisa||m.color),pNum('ReflectionFactor',m.metalness||0)
        ]]]]);
    }
    link(mats[m.uuid],pid);return true;
  }
  function node(o,pid){
    var mid=id++,g=o.isMesh&&o.geometry&&o.geometry.attributes.position?o.geometry:null;
    /* FBX padrão aplica X, depois Y, depois Z: no three isso é a ordem 'ZYX'. */
    var e=new THREE.Euler().setFromQuaternion(o.quaternion,'ZYX'),dg=180/Math.PI;
    cnt.Model++;
    objs.push(['Model',[L(mid),cls(o.name,'Model'),T(g?'Mesh':'Null')],[['Version',[I(232)]],['Properties70',[],[
      pVec('Lcl Translation',o.position.x,o.position.y,o.position.z),pVec('Lcl Rotation',e.x*dg,e.y*dg,e.z*dg),pVec('Lcl Scaling',o.scale.x,o.scale.y,o.scale.z)
    ]],['Shading',[T('T')]],['Culling',[T('CullingOff')]]]]);
    link(mid,pid);
    if(g){
      var pos=g.attributes.position,nor=g.attributes.normal,ix=g.index,V=[],F=[],N=[],cn=ix?ix.count:pos.count,gid=id++;
      for(var i=0;i<pos.count;i++)V.push(pos.getX(i),pos.getY(i),pos.getZ(i));
      for(var k=0;k+2<cn;k+=3)for(var c=0;c<3;c++){
        var j=ix?ix.getX(k+c):k+c;F.push(c===2?-(j+1):j);
        if(nor)N.push(nor.getX(j),nor.getY(j),nor.getZ(j));
      }
      var hasMat=material(Array.isArray(o.material)?o.material[0]:o.material,mid),le=[];
      var kids=[['Properties70',[],[]],['GeometryVersion',[I(124)]],['Vertices',[['d',V]]],['PolygonVertexIndex',[['i',F]]]];
      if(nor){
        kids.push(['LayerElementNormal',[I(0)],[['Version',[I(101)]],['Name',[T('')]],['MappingInformationType',[T('ByPolygonVertex')]],['ReferenceInformationType',[T('Direct')]],['Normals',[['d',N]]]]]);
        le.push('LayerElementNormal');
      }
      if(hasMat){
        kids.push(['LayerElementMaterial',[I(0)],[['Version',[I(101)]],['Name',[T('')]],['MappingInformationType',[T('AllSame')]],['ReferenceInformationType',[T('IndexToDirect')]],['Materials',[['i',[0]]]]]]);
        le.push('LayerElementMaterial');
      }
      kids.push(['Layer',[I(0)],[['Version',[I(100)]]].concat(le.map(function(t){return ['LayerElement',[],[['Type',[T(t)]],['TypedIndex',[I(0)]]]]}))]);
      cnt.Geometry++;
      objs.push(['Geometry',[L(gid),cls(o.name,'Geometry'),T('Mesh')],kids]);
      link(gid,mid);
    }
    o.children.forEach(function(ch){if(!ch.userData.mechas)node(ch,mid)});/* o FBX vai sem textura: mecha viraria retângulo chapado */
  }
  node(root,0);
  return fbxBytes([
    ['FBXHeaderExtension',[],[['FBXHeaderVersion',[I(1003)]],['FBXVersion',[I(7400)]],['EncryptionType',[I(0)]],['Creator',[T(CREATOR)]]]],
    ['FileId',[['R',[0x28,0xb3,0x2a,0xeb,0xb6,0x24,0xcc,0xc2,0xbf,0xc8,0xb0,0x2a,0xa9,0x2b,0xfc,0xf1]]]],
    ['CreationTime',[T('1970-01-01 10:00:00:000')]],['Creator',[T(CREATOR)]],
    ['GlobalSettings',[],[['Version',[I(1000)]],['Properties70',[],[
      pInt('UpAxis',1),pInt('UpAxisSign',1),pInt('FrontAxis',2),pInt('FrontAxisSign',1),pInt('CoordAxis',0),pInt('CoordAxisSign',1),
      P('UnitScaleFactor','double','Number','',[['D',100]])/* 100 cm = metros */
    ]]]],
    ['Documents',[],[['Count',[I(1)]],['Document',[L(999),T('Scene'),T('Scene')],[['RootNode',[L(0)]]]]]],
    ['References',[],[]],
    ['Definitions',[],[['Version',[I(100)]],['Count',[I(1+cnt.Model+cnt.Geometry+cnt.Material)]],['ObjectType',[T('GlobalSettings')],[['Count',[I(1)]]]]]
      .concat(Object.keys(cnt).map(function(k){return ['ObjectType',[T(k)],[['Count',[I(cnt[k])]]]]}))],
    ['Objects',[],objs],['Connections',[],conns]
  ]);
}


/* PNG sem compressão por padrão; no Node dá pra passar um deflate de verdade */
/* ---------- PNG de entrada (decalque com "imagem"): leitura síncrona, igual no navegador e no servidor ---------- */
/* base64 sem depender de atob/Buffer */
function fromB64(t){
  t=String(t).replace(/^data:[^,]*,/,'').replace(/[^A-Za-z0-9+/_-]/g,'');var A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',M={};for(var i=0;i<64;i++)M[A.charAt(i)]=i;M['-']=62;M['_']=63;
  var n=Math.floor(t.length*3/4),o=new Uint8Array(n),k=0,b=0,c=0;
  for(i=0;i<t.length;i++){b=b<<6|M[t.charAt(i)];c+=6;if(c>=8){c-=8;if(k<n)o[k++]=b>>c&255}}
  return o.subarray(0,k);
}
/* inflate (RFC 1951) no estilo do tinf: pequeno e síncrono; o navegador só tem descompressão assíncrona */
var INF=(function(){
  var LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LE=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],
    DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DE=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],
    CL=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  function tree(L,n){var t={c:new Uint16Array(16),s:new Uint16Array(n)},of=new Uint16Array(16),i,sum=0;for(i=0;i<n;i++)t.c[L[i]]++;t.c[0]=0;for(i=0;i<16;i++){of[i]=sum;sum+=t.c[i]}for(i=0;i<n;i++)if(L[i])t.s[of[L[i]]++]=i;return t}
  var fl=new Uint8Array(288),fd=new Uint8Array(30),i;for(i=0;i<144;i++)fl[i]=8;for(;i<256;i++)fl[i]=9;for(;i<280;i++)fl[i]=7;for(;i<288;i++)fl[i]=8;fd.fill(5);
  var FL=tree(fl,288),FD=tree(fd,30);
  return function(src,cap){
    var pos=0,tag=0,bc=0,out=new Uint8Array(Math.max(1024,cap||src.length*4)),op=0;
    function bit(){if(!bc){if(pos>=src.length)throw new Error('PNG cortado no meio');tag=src[pos++];bc=8}var b=tag&1;tag>>>=1;bc--;return b}
    function bits(n,base){var v=0;for(var k=0;k<n;k++)v|=bit()<<k;return v+base}
    function sym(t){var sum=0,cur=0,len=0;do{cur=2*cur+bit();if(++len>15)throw new Error('PNG com dados comprimidos inválidos');sum+=t.c[len];cur-=t.c[len]}while(cur>=0);return t.s[sum+cur]}
    function room(n){if(op+n<=out.length)return;var o2=new Uint8Array(Math.max(out.length*2,op+n));o2.set(out.subarray(0,op));out=o2}
    var fim;
    do{
      fim=bit();var tipo=bits(2,0);
      if(tipo===0){bc=0;var len=src[pos]|src[pos+1]<<8;pos+=4;if(pos+len>src.length)throw new Error('PNG cortado no meio');room(len);out.set(src.subarray(pos,pos+len),op);op+=len;pos+=len;continue}
      var lt,dt;
      if(tipo===1){lt=FL;dt=FD}
      else if(tipo===2){
        var hl=bits(5,257),hd=bits(5,1),hc=bits(4,4),cl=new Uint8Array(19),k;for(k=0;k<hc;k++)cl[CL[k]]=bits(3,0);
        var ct=tree(cl,19),L=new Uint8Array(hl+hd);
        for(k=0;k<hl+hd;){var s=sym(ct);if(s<16)L[k++]=s;else{var r,v=0;if(s===16){if(!k)throw new Error('PNG com dados comprimidos inválidos');v=L[k-1];r=bits(2,3)}else if(s===17)r=bits(3,3);else r=bits(7,11);while(r--)L[k++]=v}}
        lt=tree(L.subarray(0,hl),hl);dt=tree(L.subarray(hl),hd);
      }else throw new Error('PNG com dados comprimidos inválidos');
      for(;;){
        var c=sym(lt);if(c<256){room(1);out[op++]=c;continue}if(c===256)break;
        c-=257;var n=bits(LE[c],LB[c]),d=sym(dt),dist=bits(DE[d],DB[d]);if(dist>op)throw new Error('PNG com dados comprimidos inválidos');
        room(n);for(var q=0;q<n;q++,op++)out[op]=out[op-dist];
      }
    }while(!fim);
    return out.subarray(0,op);
  };
})();
/* PNG -> {w,h,rgba} (linha 0 = topo). Todos os tipos de cor, 1 a 16 bits, os 5 filtros, paleta com tRNS. Grande demais é reduzido pra caber em "max". */
function readPng(u,max){
  var S=[137,80,78,71,13,10,26,10];if(u.length<8||S.some(function(v,i){return u[i]!==v}))throw new Error(u[0]===0xff&&u[1]===0xd8?'a imagem é JPG; o decalque só lê PNG (converta antes)':'a imagem não é um PNG');
  var p=8,w=0,h=0,bd=0,ct=0,il=0,pal=null,trn=null,ids=[],tot=0,be=function(i){return (u[i]<<24|u[i+1]<<16|u[i+2]<<8|u[i+3])>>>0};
  while(p+8<=u.length){var n=be(p),ty=String.fromCharCode(u[p+4],u[p+5],u[p+6],u[p+7]),d=u.subarray(p+8,p+8+n);
    if(ty==='IHDR'){w=be(p+8);h=be(p+12);bd=d[8];ct=d[9];il=d[12]}else if(ty==='PLTE')pal=d;else if(ty==='tRNS')trn=d;else if(ty==='IDAT'){ids.push(d);tot+=n}else if(ty==='IEND')break;p+=12+n}
  if(!w||!h)throw new Error('PNG sem cabeçalho');if(il)throw new Error('PNG entrelaçado (interlaced) não é aceito: salve sem entrelaçar');
  if(w*h>4096*4096)throw new Error('PNG grande demais ('+w+'x'+h+')');
  var ch={0:1,2:3,3:1,4:2,6:4}[ct];if(!ch)throw new Error('PNG com tipo de cor desconhecido');
  var z=new Uint8Array(tot),o=0;ids.forEach(function(d){z.set(d,o);o+=d.length});
  var rb=Math.ceil(w*ch*bd/8),bpp=Math.max(1,ch*bd/8),raw=INF(z.subarray(2),(rb+1)*h),img=new Uint8Array(rb*h),y,x,i;
  if(raw.length<(rb+1)*h)throw new Error('PNG cortado no meio');
  for(y=0;y<h;y++){var f=raw[y*(rb+1)],a=raw.subarray(y*(rb+1)+1,(y+1)*(rb+1)),r=y*rb;
    for(i=0;i<rb;i++){var L=i>=bpp?img[r+i-bpp]:0,U=y?img[r-rb+i]:0,C=y&&i>=bpp?img[r-rb+i-bpp]:0,v=a[i];
      if(f===1)v+=L;else if(f===2)v+=U;else if(f===3)v+=(L+U)>>1;else if(f===4){var pp=L+U-C,pa=Math.abs(pp-L),pb=Math.abs(pp-U),pc=Math.abs(pp-C);v+=pa<=pb&&pa<=pc?L:pb<=pc?U:C}else if(f!==0)throw new Error('PNG com filtro desconhecido');
      img[r+i]=v&255}}
  var smp=function(y,k){if(bd===8)return img[y*rb+k];if(bd===16)return img[y*rb+k*2];var per=8/bd,b=img[y*rb+Math.floor(k/per)];return b>>(8-bd*(k%per+1))&((1<<bd)-1)},
    esc=bd<8?255/((1<<bd)-1):1,rgba=new Uint8Array(w*h*4),tk=trn&&ct===0?[trn[bd===16?0:1]]:trn&&ct===2?[trn[bd===16?0:1],trn[bd===16?2:3],trn[bd===16?4:5]]:null;
  for(y=0;y<h;y++)for(x=0;x<w;x++){var q=(y*w+x)*4,R,G,B,Al=255;
    if(ct===3){var ix=smp(y,x);R=pal?pal[ix*3]:0;G=pal?pal[ix*3+1]:0;B=pal?pal[ix*3+2]:0;if(trn&&ix<trn.length)Al=trn[ix]}
    else if(ct===0||ct===4){R=G=B=Math.round(smp(y,x*ch)*esc);if(ct===4)Al=smp(y,x*ch+1);else if(tk&&smp(y,x)===tk[0])Al=0}
    else{R=smp(y,x*ch);G=smp(y,x*ch+1);B=smp(y,x*ch+2);if(ct===6)Al=smp(y,x*ch+3);else if(tk&&R===tk[0]&&G===tk[1]&&B===tk[2])Al=0}
    rgba[q]=R;rgba[q+1]=G;rgba[q+2]=B;rgba[q+3]=Al}
  /* reduz pela média das áreas, sem mudar a proporção */
  var m=Math.max(w,h);if(max&&m>max){var k=m/max,W=Math.max(1,Math.round(w/k)),H=Math.max(1,Math.round(h/k)),o2=new Uint8Array(W*H*4);
    for(y=0;y<H;y++)for(x=0;x<W;x++){var y0=Math.floor(y*h/H),y1=Math.max(y0+1,Math.floor((y+1)*h/H)),x0=Math.floor(x*w/W),x1=Math.max(x0+1,Math.floor((x+1)*w/W)),acc=[0,0,0,0],cnt=0;
      for(var yy=y0;yy<y1;yy++)for(var xx=x0;xx<x1;xx++){var s=(yy*w+xx)*4,al=rgba[s+3];acc[0]+=rgba[s]*al;acc[1]+=rgba[s+1]*al;acc[2]+=rgba[s+2]*al;acc[3]+=al;cnt++}
      var t=(y*W+x)*4;if(acc[3]){o2[t]=Math.round(acc[0]/acc[3]);o2[t+1]=Math.round(acc[1]/acc[3]);o2[t+2]=Math.round(acc[2]/acc[3])}o2[t+3]=Math.round(acc[3]/cnt)}
    return {w:W,h:H,rgba:o2,orig:[w,h]}}
  return {w:w,h:h,rgba:rgba,orig:[w,h]};
}
/* deflate próprio (LZ77 simples + Huffman sob medida): o navegador só comprime de forma assíncrona. Uns 10% maior que o zlib. */
function deflar(d){
  var LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LE=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],
    DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DE=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],
    out=new Uint8Array(1024),op=0,ac=0,nb=0,BL=1<<17;
  function por(v,n){ac|=v<<nb;nb+=n;while(nb>=8){if(op===out.length){var m=new Uint8Array(op*2);m.set(out);out=m}out[op++]=ac&255;ac>>>=8;nb-=8}}
  function faixa(B,v){var a=0,b=B.length-1;while(a<b){var m=a+b+1>>1;if(B[m]<=v)a=m;else b=m-1}return a}
  /* tamanho de cada código, no máximo 15 bits: se passar, achata as contagens e refaz */
  function huff(F){
    var n=F.length,W=Float64Array.from(F),L;if(W.filter(function(v){return v}).length<2){if(!W[0])W[0]=1;if(!W[1])W[1]=1}
    for(;;){
      var q=[];W.forEach(function(w,i){if(w)q.push({w:w,i:i})});q.sort(function(a,b){return a.w-b.w});var p=[],a=0,b=0,tira=function(){return b>=p.length||a<q.length&&q[a].w<=p[b].w?q[a++]:p[b++]},r=null;
      for(var k=q.length-1;k>0;k--){var x=tira(),y=tira();p.push(r={w:x.w+y.w,a:x,b:y})}
      L=new Uint8Array(n);var mx=0,pilha=[[r,0]];while(pilha.length){var z=pilha.pop();if(z[0].a)pilha.push([z[0].a,z[1]+1],[z[0].b,z[1]+1]);else{L[z[0].i]=z[1];mx=Math.max(mx,z[1])}}
      if(mx<=15)break;W=W.map(function(w){return w?Math.ceil(w/4)+1:0});
    }
    var ct=new Uint16Array(17),nx=new Uint16Array(17),C=new Uint16Array(n),c=0;L.forEach(function(l){ct[l]++});ct[0]=0;for(var l=1;l<=15;l++){c=c+ct[l-1]<<1;nx[l]=c}
    for(var i=0;i<n;i++)if(L[i]){var v=nx[L[i]]++,inv=0;for(l=0;l<L[i];l++){inv=inv<<1|v&1;v>>=1}C[i]=inv}
    return {L:L,C:C};
  }
  por(0x78,8);por(1,8);var ult=new Int32Array(1<<15).fill(-1),s1=1,s2=0;for(var i=0;i<d.length;i++){s1+=d[i];s2+=s1;if((i&2047)===2047){s1%=65521;s2%=65521}}s1%=65521;s2%=65521;
  for(var ini=0;ini<d.length||!ini;ini+=BL){
    var fim=Math.min(d.length,ini+BL),T=[],F=new Uint32Array(286),G=new Uint32Array(30);F[256]=1;
    for(i=ini;i<fim;){
      var n=0,de=0;if(i+3<fim){var h=(d[i]*2654435761^d[i+1]*40503^d[i+2]*2971)>>>5&32767,j=ult[h];ult[h]=i;if(j>=0&&i-j<=32768)while(n<258&&i+n<fim&&d[j+n]===d[i+n])n++;de=i-j}
      if(n>=4){var a=faixa(LB,n),b=faixa(DB,de);F[257+a]++;G[b]++;T.push(-1,a,n-LB[a],b,de-DB[b]);i+=n}else{F[d[i]]++;T.push(d[i]);i++}
    }
    var X=huff(F),Y=huff(G);por(fim>=d.length?1:0,1);por(2,2);por(29,5);por(29,5);por(15,4);
    [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15].forEach(function(k){por(k>15?0:4,3)});/* os tamanhos vão com 4 bits fixos cada */
    [X.L,Y.L].forEach(function(l){l.forEach(function(v){por((v&1)<<3|(v&2)<<1|(v&4)>>1|(v&8)>>3,4)})});
    for(i=0;i<T.length;){if(T[i]>=0){por(X.C[T[i]],X.L[T[i]]);i++}else{por(X.C[257+T[i+1]],X.L[257+T[i+1]]);por(T[i+2],LE[T[i+1]]);por(Y.C[T[i+3]],Y.L[T[i+3]]);por(T[i+4],DE[T[i+3]]);i+=5}}
    por(X.C[256],X.L[256]);if(!d.length)break;
  }
  if(nb)por(0,8-nb);[s2>>8,s2&255,s1>>8,s1&255].forEach(function(v){por(v,8)});return out.subarray(0,op);
}
/* PNG do jeito mais leve que a imagem deixa: cinza, RGB ou RGBA, e o filtro que der o menor resto em cada linha */
function pngBytes(w,h,rgba,deflate){
  var cinza=true,opaco=true;for(var i=0;i<rgba.length;i+=4){if(rgba[i+3]!==255)opaco=false;if(rgba[i]!==rgba[i+1]||rgba[i]!==rgba[i+2])cinza=false}
  var ch=!opaco?4:cinza?1:3,lb=w*ch,raw=new Uint8Array((lb+1)*h),L=new Uint8Array(lb),A=new Uint8Array(lb),y,x,c;
  for(y=0;y<h;y++){
    for(x=0;x<w;x++)for(c=0;c<ch;c++)L[x*ch+c]=rgba[(y*w+x)*4+c];
    var melhor=null,soma=Infinity;
    for(var f=0;f<5;f++){var F=new Uint8Array(lb),t=0;
      for(x=0;x<lb;x++){var e=x>=ch?L[x-ch]:0,u=A[x],q=x>=ch?A[x-ch]:0,p=0;
        if(f===1)p=e;else if(f===2)p=u;else if(f===3)p=e+u>>1;else if(f===4){var z=e+u-q,a=Math.abs(z-e),b=Math.abs(z-u),g=Math.abs(z-q);p=a<=b&&a<=g?e:b<=g?u:q}
        var r=L[x]-p&255;F[x]=r;t+=r<128?r:256-r}
      if(t<soma){soma=t;melhor=[f,F]}}
    raw[y*(lb+1)]=melhor[0];raw.set(melhor[1],y*(lb+1)+1);var tr=A;A=L;L=tr;
  }
  var z=(deflate||deflar)(raw);
  var out=new Uint8Array(57+z.length),dv=new DataView(out.buffer),at=8;out.set([137,80,78,71,13,10,26,10]);
  function chunk(t,d){dv.setUint32(at,d.length);for(var k=0;k<4;k++)out[at+4+k]=t.charCodeAt(k);out.set(d,at+8);dv.setUint32(at+8+d.length,crc32(out.subarray(at+4,at+8+d.length)));at+=12+d.length}
  var hd=new Uint8Array(13),hv=new DataView(hd.buffer);hv.setUint32(0,w);hv.setUint32(4,h);hd[8]=8;hd[9]=ch===4?6:ch===3?2:0;
  chunk('IHDR',hd);chunk('IDAT',z);chunk('IEND',new Uint8Array(0));return out;
}
/* GLB direto, sem o exportador do three (que só roda em navegador). Cobre o que o motor gera: malhas, materiais, degradê do miolo e animação. */
function toGlb(root,clips){
  var bin=[],len=0,j={asset:{version:'2.0',generator:'Bigorna'},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[]},mi={},ni={},ti={},ext={},TY={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4'};
  function view(u8,target){var v={buffer:0,byteOffset:len,byteLength:u8.length};if(target)v.target=target;j.bufferViews.push(v);bin.push([len,u8]);len+=Math.ceil(u8.length/4)*4;return j.bufferViews.length-1}
  function acc(arr,n,target,mm){
    var a={bufferView:view(new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength),target),componentType:arr instanceof Float32Array?5126:arr instanceof Uint32Array?5125:arr instanceof Uint8Array?5121:5123,count:arr.length/n,type:TY[n]};
    if(mm){a.min=[];a.max=[];for(var k=0;k<n;k++){var lo=Infinity,hi=-Infinity;for(var i=k;i<arr.length;i+=n){if(arr[i]<lo)lo=arr[i];if(arr[i]>hi)hi=arr[i]}a.min.push(lo);a.max.push(hi)}}
    if(arr instanceof Uint8Array)a.normalized=true;j.accessors.push(a);return j.accessors.length-1;
  }
  function unit(src){var r=new Float32Array(src.length);for(var i=0;i<src.length;i+=3){var l=Math.hypot(src[i],src[i+1],src[i+2]);if(l>1e-8){r[i]=src[i]/l;r[i+1]=src[i+1]/l;r[i+2]=src[i+2]/l}else r[i+1]=1}return r}
  function textura(t,relevo){
    if(ti[t.uuid]!=null)return ti[t.uuid];var im=t.image;
    if(relevo&&!im.bytes){im={width:im.width,height:im.height,data:im.data.slice()};for(var v=1;v<im.data.length;v+=4)im.data[v]=255-im.data[v]}/* no glTF o verde aponta pra cima da imagem, e o v daqui cresce pra baixo */
    j.images=j.images||[];j.textures=j.textures||[];j.samplers=j.samplers||[];var fl=t.magFilter===THREE.NearestFilter?9728:9729,mf=t.generateMipmaps&&fl===9729?9987:fl,wr=t.wrapS===THREE.RepeatWrapping?10497:33071,si=j.samplers.findIndex(function(q){return q.magFilter===fl&&q.minFilter===mf&&q.wrapS===wr});if(si<0){j.samplers.push({magFilter:fl,minFilter:mf,wrapS:wr,wrapT:wr});si=j.samplers.length-1}
    if(im.bytes)j.images.push({bufferView:view(im.bytes),mimeType:im.mime});else j.images.push({bufferView:view(pngBytes(im.width,im.height,im.data)),mimeType:'image/png'});j.textures.push({source:j.images.length-1,sampler:si});return ti[t.uuid]=j.textures.length-1;
  }
  /* "-vcol" faz o Godot ligar a sombra gravada nos vértices; ele tira o sufixo ao importar */
  function material(m){
    if(mi[m.uuid]!=null)return mi[m.uuid];
    var o={name:m.name+(m.vertexColors?'-vcol':''),pbrMetallicRoughness:{baseColorFactor:[m.color.r,m.color.g,m.color.b,m.transparent?m.opacity:1],metallicFactor:m.metalness,roughnessFactor:m.roughness}};
    if(m.map)o.pbrMetallicRoughness.baseColorTexture={index:textura(m.map)};
    if(m.roughnessMap)o.pbrMetallicRoughness.metallicRoughnessTexture={index:textura(m.roughnessMap)};if(m.normalMap){o.normalTexture={index:textura(m.normalMap,true)};if(m.normalScale&&m.normalScale.x!==1)o.normalTexture.scale=m.normalScale.x}
    if(m.transparent)o.alphaMode='BLEND';else if(m.alphaTest>0){o.alphaMode='MASK';o.alphaCutoff=m.alphaTest}if(m.side===THREE.DoubleSide)o.doubleSided=true;
    var e=[m.emissive.r,m.emissive.g,m.emissive.b].map(function(v){return v*m.emissiveIntensity}),mx=Math.max.apply(null,e);
    if(mx>0){
      var f=Math.max(1,mx)*(m.userData.brilho||1);o.emissiveFactor=mx>1?e.map(function(v){return v/mx}):e;
      if(f>1){o.extensions={KHR_materials_emissive_strength:{emissiveStrength:f}};ext.KHR_materials_emissive_strength=1}/* a cor só vai até 1; a força vai na extensão, que Blender e Godot leem */
      if(m.emissiveMap)o.emissiveTexture={index:textura(m.emissiveMap)};
    }
    j.materials.push(o);return mi[m.uuid]=j.materials.length-1;
  }
  (function node(o){
    var n={name:o.name},at=j.nodes.length,p=o.position,q=o.quaternion,s=o.scale;j.nodes.push(n);ni[o.uuid]=at;
    if(p.x||p.y||p.z)n.translation=[p.x,p.y,p.z];if(q.x||q.y||q.z)n.rotation=[q.x,q.y,q.z,q.w];if(s.x!==1||s.y!==1||s.z!==1)n.scale=[s.x,s.y,s.z];
    if(o.isMesh&&o.geometry.attributes.position.count){
      var g=o.geometry,A=g.attributes,at2={POSITION:acc(new Float32Array(A.position.array),3,34962,true)},pr={attributes:at2,material:material(o.material)};
      if(A.normal)at2.NORMAL=acc(unit(A.normal.array),3,34962);
      if(A.uv&&(o.material.emissiveMap||o.material.map))at2.TEXCOORD_0=acc(new Float32Array(A.uv.array),2,34962);
      if(A.color&&o.material.vertexColors)at2.COLOR_0=acc(A.color.array,4,34962);
      if(g.index)pr.indices=acc(A.position.count>65535?new Uint32Array(g.index.array):new Uint16Array(g.index.array),1,34963);
      j.meshes.push({name:o.name,primitives:[pr]});n.mesh=j.meshes.length-1;
    }
    if(o.children.length)n.children=o.children.map(node);
    return at;
  })(root);
  (clips||[]).forEach(function(c){
    var an={name:c.name,samplers:[],channels:[]};
    c.tracks.forEach(function(t){
      var d=t.name.lastIndexOf('.'),k=t.name.slice(d+1),id=ni[t.name.slice(0,d)];if(id==null)return;
      an.samplers.push({input:acc(new Float32Array(t.times),1,0,true),output:acc(new Float32Array(t.values),k==='quaternion'?4:3),interpolation:'LINEAR'});
      an.channels.push({sampler:an.samplers.length-1,target:{node:id,path:{position:'translation',quaternion:'rotation',scale:'scale'}[k]}});
    });
    if(an.channels.length)(j.animations=j.animations||[]).push(an);
  });
  if(Object.keys(ext).length)j.extensionsUsed=Object.keys(ext);
  ['meshes','materials','accessors','bufferViews'].forEach(function(k){if(!j[k].length)delete j[k]});
  if(len)j.buffers=[{byteLength:len}];
  var tx=new TextEncoder().encode(JSON.stringify(j)),tl=Math.ceil(tx.length/4)*4,all=20+tl+(len?8+len:0),out=new Uint8Array(all),dv=new DataView(out.buffer);
  dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,all,true);dv.setUint32(12,tl,true);dv.setUint32(16,0x4E4F534A,true);out.fill(32,20,20+tl);out.set(tx,20);
  if(len){dv.setUint32(20+tl,len,true);dv.setUint32(24+tl,0x004E4942,true);bin.forEach(function(b){out.set(b[1],28+tl+b[0])})}
  return out;
}

return {usarHumano:usarHumano,precisaHumano:precisaHumano,HUM_FORMAS:HUM_FORMAS,ANIME_FORMAS:ANIME_FORMAS,HUM_POSES:HUM_POSES,HUM_DEDOS:HUM_DEDOS,EXPR:EXPR,IMAGENS:IMAGENS,fotosDe:fotosDe,deflar:deflar,FAZ:FAZ,TEXTURAS:TEXTURAS,readPng:readPng,fromB64:fromB64,MASSA_ALVO:MASSA_ALVO,MASSA_EIXO:MASSA_EIXO,MATDEF:MATDEF,MATS:MATS,MAXNOS:MAXNOS,MAXPROF:MAXPROF,P3:P3,PAL:PAL,PALNAMES:PALNAMES,TIPOS:TIPOS,addrOf:addrOf,applyPalette:applyPalette,applyPatch:applyPatch,arr3:arr3,basisFor:basisFor,buildClips:buildClips,buildList:buildList,buildSpec:buildSpec,centrarExtrusoes:centrarExtrusoes,chamferBox:chamferBox,clamp01:clamp01,cleanPoly:cleanPoly,coreMat:coreMat,countTris:countTris,crackedGeos:crackedGeos,crc32:crc32,crease:crease,curveGeo:curveGeo,deformObject:deformObject,placements:placements,usarSolidos:usarSolidos,precisaSolidos:precisaSolidos,RAIZ:RAIZ,acharAlvo:acharAlvo,sweepGeo:sweepGeo,voxelGeo:voxelGeo,voxelObject:voxelObject,cutPoly:cutPoly,defineMat:defineMat,edgeDist:edgeDist,ensureNames:ensureNames,extrudeGeo:extrudeGeo,f2:f2,fbxBytes:fbxBytes,findPart:findPart,fmtSpec:fmtSpec,frameGeo:frameGeo,freeContourGeo:freeContourGeo,gearGeo:gearGeo,getMat:getMat,growBranches:growBranches,growRoots:growRoots,hasLocked:hasLocked,insetPoly:insetPoly,isPatch:isPatch,leafClusterGeo:leafClusterGeo,leafGeo:leafGeo,lin:lin,loopLen:loopLen,makeCracked:makeCracked,makeExtrusion:makeExtrusion,makePart:makePart,massaBuild:massaBuild,massaForms:massaForms,massaGeo:massaGeo,massaMesh:massaMesh,matKey:matKey,mergeGeos:mergeGeos,mirrorCopy:mirrorCopy,nodeRef:nodeRef,nodesOn:nodesOn,num:num,organicBlobGeo:organicBlobGeo,organicFoliageGeo:organicFoliageGeo,parseHex:parseHex,pathKey:pathKey,pathLocked:pathLocked,pathOf:pathOf,pngBytes:pngBytes,polyArea:polyArea,polyIn:polyIn,rad:rad,reflectXf:reflectXf,registerSpecMaterials:registerSpecMaterials,rng:rng,rockGeo:rockGeo,roundShape:roundShape,slug:slug,taperGeo:taperGeo,toFbx:toFbx,toGlb:toGlb,trackAnim:trackAnim,trunkGeo:trunkGeo,tubeGeo:tubeGeo,vec3:vec3};
}
return {criar:criar};
});
