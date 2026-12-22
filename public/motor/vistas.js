/* Desenha FRENTE, LADO, TOPO e 3/4 sem navegador nem placa de vídeo, pra IA olhar o que fez. Mesmas câmeras da folha da página. */
(function(raiz,f){if(typeof module==='object'&&module.exports)module.exports=f();else raiz.BigornaVistas=f()})(typeof self!=='undefined'?self:this,function(){
'use strict';
var LETRA={F:'7C4078404040',R:'784478504844',E:'7C407840407C',N:'4464544C4444',T:'7C1010101010',L:'40404040407C',A:'3844447C4444',D:'784444444478',O:'384444444438',P:'784478404040','3':'780838080878','4':'44447C040404','/':'040810204000',C:'3C404040403C',M:'446C54444444',' ':'000000000000',',':'000000001020','0':'384C54644438','1':'103010101038','2':'38440810207C','5':'7C4078044438','6':'384078444438','7':'7C0408102020','8':'384438444438','9':'3844443C0438',B:'784478444478',I:'381010101038',U:'444444444438',S:'384038044438','%':'64680810264C'};
var FUNDO=[.29,.32,.37];
function criar(THREE){
  var LIN=new Float32Array(256);for(var li=0;li<256;li++)LIN[li]=Math.pow(li/255,2.2);
  var srgb=function(v){v=v<0?0:v>1?1:v;return v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055};
  /* As luzes somam até ~2x a cor: cortar em 1 deixava creme, osso e areia brancos. A curva (ACES, aproximação de Narkowicz) vai no brilho e não em cada canal, pra cor clara não virar cinza */
  var aces=function(x){return x<=0?0:x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)},tom=function(C,o,r,g,b){var y=.2126*r+.7152*g+.0722*b,f=y>0?aces(y)/y:0;C[o]=r*f;C[o+1]=g*f;C[o+2]=b*f};
  /* A textura e as versões menores dela: de longe usa a média, senão o desenho fino vira chiado */
  var MIP=typeof WeakMap==='function'?new WeakMap():null;
  function menores(im){
    var r=MIP&&MIP.get(im.data);if(r)return r;r=[{w:im.width,h:im.height,d:im.data}];
    while(r[r.length-1].w>1&&r[r.length-1].h>1){var a=r[r.length-1],w=a.w>>1,h=a.h>>1,d=new Uint8Array(w*h*4);
      for(var y=0;y<h;y++)for(var x=0;x<w;x++)for(var c=0;c<4;c++){var o=(y*2*a.w+x*2)*4+c;d[(y*w+x)*4+c]=(a.d[o]+a.d[o+4]+a.d[o+a.w*4]+a.d[o+a.w*4+4]+2)>>2}
      r.push({w:w,h:h,d:d})}
    if(MIP)MIP.set(im.data,r);return r;
  }
  function amostra(l,nv,tu,tv){var q=l[Math.min(l.length-1,nv)];return {d:q.d,i:(Math.min(q.h-1,Math.floor(tv*q.h))*q.w+Math.min(q.w-1,Math.floor(tu*q.w)))*4}}
  /* Junta as malhas em triângulos no mundo, já com a cor da luz em cada vértice */
  function coleta(root){
    var L=[];root.updateMatrixWorld(true);
    var d1=new THREE.Vector3(3,5,4).normalize(),d2=new THREE.Vector3(-4,2,-3).normalize();
    root.traverse(function(o){
      if(!o.isMesh||!o.geometry.attributes.position)return;
      var g=o.geometry,m=o.material,n=g.attributes.position.count,P=new Float32Array(n*3),C=new Float32Array(n*3),v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(o.matrixWorld),k=1-.5*(m.metalness||0),e=m.emissive,ei=m.emissiveIntensity,map=m.emissiveMap&&m.emissiveMap.image,tin=m.vertexColors&&g.attributes.color||null,acesa=e.r+e.g+e.b>0,cr1=acesa?null:tin,cr2=acesa?tin:null;/* sombra e pintura por vértice. Em quem brilha elas valem só na luz que bate: o brilho próprio soma por cima, sem escurecer */
      for(var i=0;i<n;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld);P[i*3]=v.x;P[i*3+1]=v.y;P[i*3+2]=v.z;
        v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize();
        var h=v.y*.5+.5,l=1.1*Math.max(0,v.dot(d1))+.35*Math.max(0,v.dot(d2)),er=e.r*ei,eg=e.g*ei,eb=e.b*ei;
        if(map){var q=Math.min(map.width-1,Math.max(0,Math.floor(g.attributes.uv.getX(i)*map.width)))*4,f=function(c){return Math.pow(map.data[q+c]/255,2.2)};er*=f(0);eg*=f(1);eb*=f(2)}
        var cr=cr2?cr2.getX(i)/255:1,cg=cr2?cr2.getY(i)/255:1,cb=cr2?cr2.getZ(i)/255:1;/* a textura (map) é lida por pixel em tela() */
        tom(C,i*3,cr*m.color.r*k*(l+.95*(.1+.9*h))+er,cg*m.color.g*k*(l+.95*(.12+.88*h))+eg,cb*m.color.b*k*(l+.95*(.16+.84*h))+eb);
        if(cr1){C[i*3]*=cr1.getX(i)/255;C[i*3+1]*=cr1.getY(i)/255;C[i*3+2]*=cr1.getZ(i)/255}
      }
      var tx=m.map&&m.map.image&&m.map.image.data&&g.attributes.uv?{w:m.map.image.width,h:m.map.image.height,d:m.map.image.data,uv:g.attributes.uv.array,rep:m.map.wrapS===THREE.RepeatWrapping,corte:m.alphaTest>0?m.alphaTest*255:0}:null;
      if(tx&&tx.rep)tx.mip=menores(m.map.image);
      /* relevo e brilho: a luz é refeita em cada pixel */
      var rv=null,liso=!tx&&!map&&m.roughness<.6&&!(m.transparent&&m.opacity<1);if(tx&&(m.normalMap||m.roughnessMap)||liso){
        rv={so:cr1&&cr1.array,ti:cr2&&cr2.array,N:new Float32Array(n*3),al:[m.color.r,m.color.g,m.color.b],em:[e.r*ei,e.g*ei,e.b*ei],n:tx&&m.normalMap&&menores(m.normalMap.image),b:tx&&m.roughnessMap&&menores(m.roughnessMap.image),r:m.roughness,m:m.metalness};
        for(i=0;i<n;i++){v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize();rv.N[i*3]=v.x;rv.N[i*3+1]=v.y;rv.N[i*3+2]=v.z}
      }
      L.push({P:P,C:C,T:tx,R:rv,I:g.index&&g.index.array,n:g.index?g.index.count:n,a:m.transparent?m.opacity:1,dois:m.side===THREE.DoubleSide});
    });
    return L;
  }
  function tela(L,mvp,w,cam,fundo){
    var d1=new THREE.Vector3(3,5,4).normalize(),d2=new THREE.Vector3(-4,2,-3).normalize(),olho=cam.position,vd=cam.isOrthographicCamera?cam.getWorldDirection(new THREE.Vector3()).negate():null,cl=[0,0,0];
    var buf=new Float32Array(w*w*3),Z=new Float32Array(w*w).fill(Infinity);for(var i=0;i<buf.length;i+=3){var f0=fundo?fundo(i/3%w/w,(i/3/w|0)/w):FUNDO;buf[i]=f0[0];buf[i+1]=f0[1];buf[i+2]=f0[2]}
    var e=mvp.elements;
    function passa(m){
      var TX=m.T,RV=m.R,n=m.P.length/3,X=new Float32Array(n),Y=new Float32Array(n),D=new Float32Array(n),Q=new Float32Array(n),i,P=m.P,C=m.C;
      for(i=0;i<n;i++){var x=P[i*3],y=P[i*3+1],z=P[i*3+2],q=e[3]*x+e[7]*y+e[11]*z+e[15];Q[i]=q;X[i]=((e[0]*x+e[4]*y+e[8]*z+e[12])/q+1)*w/2;Y[i]=(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/q)*w/2;D[i]=(e[2]*x+e[6]*y+e[10]*z+e[14])/q}
      for(var t=0;t+2<m.n;t+=3){
        var a=m.I?m.I[t]:t,b=m.I?m.I[t+1]:t+1,c=m.I?m.I[t+2]:t+2;
        if(Q[a]<=0||Q[b]<=0||Q[c]<=0)continue;/* vértice atrás da câmera (perspectiva com foco): a projeção inverte e vira triângulo gigante */
        var ar=(X[b]-X[a])*(Y[c]-Y[a])-(X[c]-X[a])*(Y[b]-Y[a]);
        if(!ar||ar>0&&!m.dois)continue;/* y da tela é pra baixo: de frente dá negativo */
        var x0=Math.max(0,Math.ceil(Math.min(X[a],X[b],X[c])-.5)),x1=Math.min(w-1,Math.floor(Math.max(X[a],X[b],X[c])-.5)),y0=Math.max(0,Math.ceil(Math.min(Y[a],Y[b],Y[c])-.5)),y1=Math.min(w-1,Math.floor(Math.max(Y[a],Y[b],Y[c])-.5));
        var nv=0,tg0=null,bt0=null;
        if(TX&&TX.mip){
          var W=TX.uv,ua=W[b*2]-W[a*2],va=W[b*2+1]-W[a*2+1],ub=W[c*2]-W[a*2],vb=W[c*2+1]-W[a*2+1],du=ua*vb-ub*va;nv=Math.max(0,Math.round(.5*Math.log2(Math.abs(du)*TX.w*TX.h/Math.abs(ar)+1e-9)));
          if(RV&&RV.n&&Math.abs(du)>1e-12){var E=[0,1,2].map(function(k){return P[b*3+k]-P[a*3+k]}),F=[0,1,2].map(function(k){return P[c*3+k]-P[a*3+k]});tg0=E.map(function(x,k){return (x*vb-F[k]*va)/du});bt0=E.map(function(x,k){return (F[k]*ua-x*ub)/du});[tg0,bt0].forEach(function(t){var l=Math.hypot(t[0],t[1],t[2])||1;t[0]/=l;t[1]/=l;t[2]/=l})}
        }
        for(var py=y0;py<=y1;py++)for(var px=x0;px<=x1;px++){
          var sx=px+.5,sy=py+.5,u=((X[b]-sx)*(Y[c]-sy)-(X[c]-sx)*(Y[b]-sy))/ar,v=((X[c]-sx)*(Y[a]-sy)-(X[a]-sx)*(Y[c]-sy))/ar,s=1-u-v;if(u<0||v<0||s<0)continue;
          var d=u*D[a]+v*D[b]+s*D[c],k=py*w+px;if(d<-1||d>1||d>=Z[k])continue;
          var tr=1,tg=1,tb=1;
          if(TX&&!vd){var qa=u/Q[a],qb=v/Q[b],qc=s/Q[c],qs=qa+qb+qc;u=qa/qs;v=qb/qs;s=qc/qs}/* perspectiva: sem isto a textura quebra na diagonal de cada face grande */
          if(TX){var U=TX.uv,tu=u*U[a*2]+v*U[b*2]+s*U[c*2],tv=u*U[a*2+1]+v*U[b*2+1]+s*U[c*2+1];
            if(TX.rep){tu-=Math.floor(tu);tv-=Math.floor(tv)}
            if(TX.mip){var am=amostra(TX.mip,nv,tu,tv);tr=LIN[am.d[am.i]];tg=LIN[am.d[am.i+1]];tb=LIN[am.d[am.i+2]]}else{var ti=(Math.min(TX.h-1,Math.max(0,Math.floor(tv*TX.h)))*TX.w+Math.min(TX.w-1,Math.max(0,Math.floor(tu*TX.w))))*4;if(TX.corte&&TX.d[ti+3]<TX.corte)continue;tr=LIN[TX.d[ti]];tg=LIN[TX.d[ti+1]];tb=LIN[TX.d[ti+2]]}}
          if(m.a===1)Z[k]=d;/* depois do recorte: pixel transparente do decalque não tampa o que está atrás */
          var tt=[tr,tg,tb],luz=null,bri=0;
          if(RV){
            var N=RV.N,nx=u*N[a*3]+v*N[b*3]+s*N[c*3],ny=u*N[a*3+1]+v*N[b*3+1]+s*N[c*3+1],nz=u*N[a*3+2]+v*N[b*3+2]+s*N[c*3+2],l;
            if(tg0){am=amostra(RV.n,nv,tu,tv);var mx=am.d[am.i]/127.5-1,my=am.d[am.i+1]/127.5-1,mz=am.d[am.i+2]/127.5-1;l=1/(Math.hypot(nx,ny,nz)||1);
              nx=nx*l*mz+tg0[0]*mx+bt0[0]*my;ny=ny*l*mz+tg0[1]*mx+bt0[1]*my;nz=nz*l*mz+tg0[2]*mx+bt0[2]*my}
            l=1/(Math.hypot(nx,ny,nz)||1);nx*=l;ny*=l;nz*=l;
            var asp=RV.r,met=RV.m;if(RV.b){am=amostra(RV.b,nv,tu,tv);asp*=am.d[am.i+1]/255;met*=am.d[am.i+2]/255}
            var nl=Math.max(0,nx*d1.x+ny*d1.y+nz*d1.z),kl=1.1*nl+.35*Math.max(0,nx*d2.x+ny*d2.y+nz*d2.z),he=ny*.5+.5,kk=1-.5*met,al=RV.al,em=RV.em;if(RV.ti)al=[0,1,2].map(function(h){return al[h]*(u*RV.ti[a*4+h]+v*RV.ti[b*4+h]+s*RV.ti[c*4+h])/255});
            tom(cl,0,al[0]*kk*(kl+.95*(.1+.9*he))+em[0],al[1]*kk*(kl+.95*(.12+.88*he))+em[1],al[2]*kk*(kl+.95*(.16+.84*he))+em[2]);luz=cl;if(RV.so)for(var sh=0;sh<3;sh++)cl[sh]*=(u*RV.so[a*4+sh]+v*RV.so[b*4+sh]+s*RV.so[c*4+sh])/255;
            var ex=vd?vd.x:olho.x-(u*P[a*3]+v*P[b*3]+s*P[c*3]),ey=vd?vd.y:olho.y-(u*P[a*3+1]+v*P[b*3+1]+s*P[c*3+1]),ez=vd?vd.z:olho.z-(u*P[a*3+2]+v*P[b*3+2]+s*P[c*3+2]);l=1/(Math.hypot(ex,ey,ez)||1);
            var hx=ex*l+d1.x,hy=ey*l+d1.y,hz=ez*l+d1.z;l=1/(Math.hypot(hx,hy,hz)||1);var pw=Math.min(300,2/Math.max(.006,asp*asp*asp*asp));
            bri=nl*Math.pow(Math.max(0,(nx*hx+ny*hy+nz*hz)*l),pw)*Math.min(1.2,(pw+8)/60)*(.12+.88*met);
          }
          for(var h=0;h<3;h++){var cor=luz?luz[h]*tt[h]+bri*(1-met+met*RV.al[h]*tt[h]):(u*C[a*3+h]+v*C[b*3+h]+s*C[c*3+h])*tt[h];buf[k*3+h]=buf[k*3+h]*(1-m.a)+Math.min(1,cor)*m.a}
        }
      }
    }
    L.forEach(function(m){if(m.a===1)passa(m)});L.forEach(function(m){if(m.a<1)passa(m)});return buf;
  }
  /* Medida redonda (1, 2 ou 5 vezes potência de 10) perto de um quarto do quadro, e o texto dela */
  function regua(quadro){
    var alvo=quadro/4,p=Math.pow(10,Math.floor(Math.log10(alvo))),m=[5,2,1].map(function(f){return f*p}).filter(function(v){return v<=alvo})[0]||p;
    var txt=m>=1?fmt(m)+' M':m>=.01?fmt(m*100)+' CM':fmt(m*1000)+' MM';return {m:+m.toPrecision(3),txt:txt};
  }
  function fmt(v){return (+v.toPrecision(3)).toString().replace('.',',')}
  /* Folha 2x2 em RGBA. lado = pixels da folha inteira. opcoes.caixa (Box3) enquadra só essa parte, em vez do modelo todo */
  function folha(root,lado,opcoes){
    var W=Math.max(256,Math.min(1536,Math.round(lado||1024)/2*2)),t=W/2,ss=2,px=new Uint8Array(W*W*4).fill(255),box=opcoes&&opcoes.caixa||new THREE.Box3().setFromObject(root);if(box.isEmpty())return null;
    var c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3()),M=Math.max(s.x,s.y,s.z,.01),half=M*.62,raio=s.length()/2*1.05+M*.01,L=coleta(root),rg=regua(half*2);
    var escreve=function(txt,x0,y0,z,cor){txt.split('').forEach(function(ch){
      var g=LETRA[ch]||'';for(var l=0;l<6;l++){var bits=parseInt(g.substr(l*2,2),16);for(var k=0;k<7;k++)if(bits>>(6-k)&1)for(var y=0;y<z;y++)for(var x=0;x<z;x++){var o=((y0+l*z+y)*W+x0+k*z+x)*4;px[o]=px[o+1]=px[o+2]=cor}}
      x0+=z*7;
    })};
    [['FRENTE',[0,0,1],[0,1,0],1],['LADO',[1,0,0],[0,1,0],1],['TOPO',[0,1,0],[0,0,-1],1],['3/4',[1,.75,1],[0,1,0],0]].forEach(function(v,i){
      var dir=new THREE.Vector3().fromArray(v[1]).normalize(),cam;
      /* near e far abraçam só a caixa enquadrada: com foco, o resto do modelo na frente é cortado */
      if(v[3]){cam=new THREE.OrthographicCamera(-half,half,half,-half,M*20-raio,M*20+raio);cam.position.copy(c).add(dir.multiplyScalar(M*20))}
      else{cam=new THREE.PerspectiveCamera(30,1,Math.max(M*.01,M*3.1-raio),M*3.1+raio);cam.position.copy(c).add(dir.multiplyScalar(M*3.1))}
      cam.up.fromArray(v[2]);cam.lookAt(c);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
      var b=tela(L,new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorld.clone().invert()),t*ss,cam),ox=i%2*t,oy=(i>>1)*t,x,y,h;
      for(y=0;y<t;y++)for(x=0;x<t;x++){
        var o=((oy+y)*W+ox+x)*4;
        for(h=0;h<3;h++){var q=(y*ss*t*ss+x*ss)*3+h,r=t*ss*3;px[o+h]=x===0&&i%2||y===0&&i>1?125:srgb((b[q]+b[q+3]+b[q+r]+b[q+r+3])/4)*255}
      }
      /* letras 6x6 desenhadas na mão: servidor não tem fonte */
      var z=Math.max(2,Math.round(t/256));escreve(v[0],ox+z*5,oy+z*5,z,16);
      /* régua nas vistas retas (no 3/4 a perspectiva muda a medida com a distância) */
      if(v[3]){
        var bl=Math.round(rg.m/(half*2)*t),bx=ox+z*5,by=oy+t-z*6,e=Math.max(1,z>>1);
        for(y=-z*2;y<=0;y++)for(x=0;x<=bl;x++)if(y>-e||x<e||x>bl-e){var o=((by+y)*W+bx+x)*4;px[o]=px[o+1]=px[o+2]=16}
        escreve(rg.txt,bx,by-z*10,z,16);
      }
    });
    return {largura:W,altura:W,rgba:px,quadro_m:+(half*2).toPrecision(3),regua_m:rg.m};
  }
  /* Capa da galeria: só o 3/4, um pouco mais baixo que o da folha, com o modelo enchendo o quadro e fundo escuro com luz atrás */
  function capa(root,lado){
    var W=Math.max(64,Math.min(1024,Math.round(lado||640))),ss=2,box=new THREE.Box3().setFromObject(root);if(box.isEmpty())return null;
    var c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3()),raio=Math.max(s.length()/2,.005),L=coleta(root),dist=raio*4.2;
    var cam=new THREE.PerspectiveCamera(30,1,dist-raio*1.1,dist+raio*1.1);cam.position.copy(c).add(new THREE.Vector3(.8,.5,1).normalize().multiplyScalar(dist));cam.lookAt(c);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
    var mvp=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorld.clone().invert()),v=new THREE.Vector3(),x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    L.forEach(function(m){for(var i=0;i<m.P.length;i+=3){v.set(m.P[i],m.P[i+1],m.P[i+2]).applyMatrix4(mvp);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)}});
    var z=1.64/Math.max(x1-x0,y1-y0,1e-6);/* recorta a imagem em volta do que aparece, com 9% de folga de cada lado */
    mvp.premultiply(new THREE.Matrix4().set(z,0,0,-z*(x0+x1)/2,0,z,0,-z*(y0+y1)/2,0,0,1,0,0,0,0,1));
    var b=tela(L,mvp,W*ss,cam,function(x,y){var d=Math.min(1,Math.hypot(x-.5,y-.46)/.72),k=(1-d)*(1-d);return [.012+.075*k,.0125+.078*k,.015+.088*k]}),px=new Uint8Array(W*W*4).fill(255),r=W*ss*3;
    for(var y=0;y<W;y++)for(var x=0;x<W;x++)for(var h=0;h<3;h++){var q=(y*ss*W*ss+x*ss)*3+h;px[(y*W+x)*4+h]=srgb((b[q]+b[q+3]+b[q+r]+b[q+r+3])/4)*255}
    return {largura:W,altura:W,rgba:px};
  }
  /* Câmera de qualquer ângulo. giro: 0 = de frente, 90 = do lado +X, 180 = de costas; altura: graus acima do chão; lente: graus (menor = mais achatado).
     Com "ponto" e "raio", chega perto daquele lugar */
  function camera(box,o){
    var c=o.ponto?new THREE.Vector3().fromArray(o.ponto):box.getCenter(new THREE.Vector3()),R=Math.max(.002,o.ponto?+o.raio||.2:box.getSize(new THREE.Vector3()).length()/2),fov=Math.max(5,Math.min(90,+o.lente||30)),g=(+o.giro||0)*Math.PI/180,a=Math.max(-89.9,Math.min(89.9,+o.altura||0))*Math.PI/180,d=R/Math.sin(fov*Math.PI/360)*1.02,
      cam=new THREE.PerspectiveCamera(fov,1,Math.max(d-R*(o.ponto?1:1.1),d*.02),d+(o.ponto?box.getSize(new THREE.Vector3()).length()+R:R*1.1));
    cam.position.set(Math.sin(g)*Math.cos(a),Math.sin(a),Math.cos(g)*Math.cos(a)).multiplyScalar(d).add(c);cam.lookAt(c);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
    return {cam:cam,dist:d,mvp:new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorld.clone().invert())};
  }
  /* zoom e deslocamento na imagem pronta: [z,x,y,inclina], em meia largura do quadro; inclina em graus, pra esquerda */
  function enquadra(mvp,e){var a=(e[3]||0)*Math.PI/180,c=e[0]*Math.cos(a),s=e[0]*Math.sin(a);return mvp.clone().premultiply(new THREE.Matrix4().set(c,-s,0,e[1],s,c,0,e[2],0,0,1,0,0,0,0,1))}
  /* Uma vista só. Sem "ponto" nem "enquadre", o modelo enche o quadro com folga */
  function cena(root,o){
    var W=Math.max(64,Math.min(1536,Math.round(o.lado||768))),ss=2,box=new THREE.Box3().setFromObject(root);if(box.isEmpty())return null;
    var L=coleta(root),k=camera(box,o),e=o.enquadre,v=new THREE.Vector3(),x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    if(!e&&!o.ponto){L.forEach(function(m){for(var i=0;i<m.P.length;i+=3){v.set(m.P[i],m.P[i+1],m.P[i+2]).applyMatrix4(k.mvp);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)}});var z=1.8/Math.max(x1-x0,y1-y0,1e-6);e=[z,-z*(x0+x1)/2,-z*(y0+y1)/2]}
    var mvp=e?enquadra(k.mvp,e):k.mvp,b=tela(L,mvp,W*ss,k.cam),px=new Uint8Array(W*W*4).fill(255),r=W*ss*3;
    for(var y=0;y<W;y++)for(var x=0;x<W;x++)for(var h=0;h<3;h++){var q=(y*ss*W*ss+x*ss)*3+h;px[(y*W+x)*4+h]=srgb((b[q]+b[q+3]+b[q+r]+b[q+r+3])/4)*255}
    return {largura:W,altura:W,rgba:px,mvp:mvp,dist:k.dist,enquadre:e};
  }
  /* texto em pixels, pra outras folhas usarem a mesma letra */
  function escrever(px,W,txt,x0,y0,z,cor){String(txt).split('').forEach(function(ch){var g=LETRA[ch]||'';for(var l=0;l<6;l++){var bits=parseInt(g.substr(l*2,2),16);for(var k=0;k<7;k++)if(bits>>(6-k)&1)for(var y=0;y<z;y++)for(var x=0;x<z;x++){var o=((y0+l*z+y)*W+x0+k*z+x)*4;px[o]=cor[0];px[o+1]=cor[1];px[o+2]=cor[2]}}x0+=z*7})}
  return {folha:folha,capa:capa,cena:cena,camera:camera,enquadra:enquadra,escrever:escrever};
}
return {criar:criar};
});
