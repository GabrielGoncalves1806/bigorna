/* Compara o modelo com a foto de referência: separa a foto do fundo, acha de que ângulo ela foi tirada, e mostra onde a silhueta não bate. Igual no navegador e no Node. */
(function(raiz,f){if(typeof module==='object'&&module.exports)module.exports=f();else raiz.BigornaComparar=f()})(typeof self!=='undefined'?self:this,function(){
'use strict';
var N=96,MEIO=200,FINO=288;/* lado da grade: pra procurar o ângulo e pra medir a diferença */
function criar(THREE,V){
  var lum=function(r,g,b){return .3*r+.59*g+.11*b};
  /* ---- foto: o que é objeto e o que é fundo ---- */
  function silhueta(im){
    var w=im.w,h=im.h,p=im.rgba,n=w*h,m=new Uint8Array(n),i,vazio=0,fundo='liso';
    for(i=0;i<n;i++)if(p[i*4+3]<128)vazio++;
    if(vazio>n*.02){fundo='transparente';for(i=0;i<n;i++)m[i]=p[i*4+3]>=128?1:0}
    else{
      /* o fundo entra pelas bordas e só passa onde a cor muda devagar: aguenta degradê e sombra no chão, e para no contorno */
      var fila=new Int32Array(n),ini=0,fim=0,ref=new Uint8Array(n),bd=[],q=function(a,b){return Math.abs(p[a*4]-p[b*4])+Math.abs(p[a*4+1]-p[b*4+1])+Math.abs(p[a*4+2]-p[b*4+2])};
      for(i=0;i<w;i++)bd.push(i,(h-1)*w+i);for(i=0;i<h;i++)bd.push(i*w,i*w+w-1);
      /* cor do fundo: a mais comum na borda. Quem está na borda e foge dela é objeto cortado */
      var H={},top=null;bd.forEach(function(b){var k=(p[b*4]>>4)+','+(p[b*4+1]>>4)+','+(p[b*4+2]>>4);H[k]=(H[k]||0)+1});
      var comuns=Object.keys(H).sort(function(a,b){return H[b]-H[a]}).slice(0,12),soma=comuns.reduce(function(s,k){return s+H[k]},0);var lados={},poe=function(b,l){var k=(p[b*4]>>4)+','+(p[b*4+1]>>4)+','+(p[b*4+2]>>4);(lados[k]=lados[k]||[0,0,0,0])[l]++};for(i=0;i<w;i++){poe(i,0);poe((h-1)*w+i,1)}for(i=0;i<h;i++){poe(i*w,2);poe(i*w+w-1,3)}
      /* cor que só encosta num lado é o objeto saindo do quadro, não é fundo */
      top=comuns.filter(function(k,j){return j===0||H[k]>bd.length*.015&&lados[k].filter(function(v,l){return v>(l<2?w:h)*.02}).length>1}).map(function(k){return k.split(',').map(function(v){return v*16+8})});
      if(soma<bd.length*.45)return {ok:false,w:w,h:h,m:m,area:0,fundo:'bagunçado'};
      /* quanto o fundo treme (JPEG, granulado) decide a folga */
      var tr=[];for(i=1;i<bd.length;i++)if(Math.abs(bd[i]-bd[i-1])<=2*w)tr.push(q(bd[i],bd[i-1])/3);tr.sort(function(a,b){return a-b});var ruido=Math.min(8,tr[(tr.length*.7)|0]||0),TL=11+3*ruido,TC=7+2*ruido,PASSO=5+2.5*ruido,rl=new Float32Array(n),ru=new Float32Array(n),rv=new Float32Array(n),
        cor=function(a){var R=p[a*4],G=p[a*4+1],B=p[a*4+2];return [lum(R,G,B),R-G,B-G]},anda=function(d){return d>.6?.6:d<-.6?-.6:d};
      bd.forEach(function(b){if(!ref[b]&&top.some(function(c){return Math.abs(p[b*4]-c[0])+Math.abs(p[b*4+1]-c[1])+Math.abs(p[b*4+2]-c[2])<42})){var c=cor(b);ref[b]=1;rl[b]=c[0];ru[b]=c[1];rv[b]=c[2];fila[fim++]=b}});
      /* cada passo compara com a cor que o fundo vinha tendo, que só muda aos poucos. Sombra escurece sem mudar de cor; pelo creme em fundo branco muda, e para */
      while(ini<fim){var a=fila[ini++],x=a%w,y=(a/w)|0,viz=[x>0?a-1:-1,x<w-1?a+1:-1,y>0?a-w:-1,y<h-1?a+w:-1],l0=lum(p[a*4],p[a*4+1],p[a*4+2]);for(var k=0;k<4;k++){var b=viz[k];if(b<0||ref[b])continue;var c=cor(b),dl=c[0]-rl[a],du=c[1]-ru[a],dv=c[2]-rv[a];if(Math.abs(dl)>TL||Math.abs(du)>TC||Math.abs(dv)>TC||Math.abs(c[0]-l0)>PASSO)continue;ref[b]=1;rl[b]=rl[a]+anda(dl);ru[b]=ru[a]+anda(du)*.3;rv[b]=rv[a]+anda(dv)*.3;fila[fim++]=b}}
      for(i=0;i<n;i++)m[i]=ref[i]?0:1;
      m=limpa(m,w,h);
      /* pedaço preso da cor do fundo: vão entre o braço e o corpo, ou parte branca do objeto? Só olhando não dá pra saber */
      var duv=new Uint8Array(n),vis=new Uint8Array(n);
      for(i=0;i<n;i++)if(m[i]&&!vis[i]&&igual(i)){var f=[i],z=0;vis[i]=1;while(z<f.length){var a=f[z++],x=a%w;[x>0?a-1:-1,x<w-1?a+1:-1,a-w,a+w].forEach(function(b){if(b>=0&&b<n&&m[b]&&!vis[b]&&igual(b)){vis[b]=1;f.push(b)}})}if(f.length>n*.0006)f.forEach(function(b){duv[b]=1})}
    }
    function igual(a){return top.some(function(c){return Math.abs(p[a*4]-c[0])<13&&Math.abs(p[a*4+1]-c[1])<13&&Math.abs(p[a*4+2]-c[2])<13})}
    var ar=0;for(i=0;i<n;i++)ar+=m[i];ar/=n;
    return {ok:ar>.02&&ar<.93,w:w,h:h,m:m,d:duv,area:ar,fundo:ar>.02&&ar<.93?fundo:'bagunçado'};
  }
  /* tira fiapo solto e tapa buraquinho */
  function limpa(m,w,h){
    var n=w*h,id=new Int32Array(n).fill(-1),fila=new Int32Array(n),tam=[],i;
    for(i=0;i<n;i++)if(id[i]<0){var c=tam.length,ini=0,fim=0,v=m[i];fila[fim++]=i;id[i]=c;while(ini<fim){var a=fila[ini++],x=a%w;[x>0?a-1:-1,x<w-1?a+1:-1,a-w,a+w].forEach(function(b){if(b>=0&&b<n&&id[b]<0&&m[b]===v){id[b]=c;fila[fim++]=b}})}tam.push(fim)}
    var maior=0,mi=-1,cx={};for(i=0;i<n;i++)if(m[i]){var q=id[i],X=i%w,Y=(i/w)|0,c=cx[q]||(cx[q]=[X,X,Y,Y]);c[0]=Math.min(c[0],X);c[1]=Math.max(c[1],X);c[3]=Y;if(tam[q]>maior){maior=tam[q];mi=q}}
    /* pedaço pequeno, no canto da foto e fora da caixa do objeto: logo, marca d'água */
    Object.keys(cx).forEach(function(q){var a=cx[q],b=cx[mi],canto=Math.abs((a[0]+a[1])/2/w-.5)>.27&&Math.abs((a[2]+a[3])/2/h-.5)>.27;if(canto&&tam[q]<maior*.3&&(a[0]>b[1]||a[1]<b[0]||a[2]>b[3]||a[3]<b[2]))tam[q]=0});
    var r=new Uint8Array(n);for(i=0;i<n;i++)r[i]=m[i]?tam[id[i]]>=Math.max(20,maior*.02)?1:0:tam[id[i]]<n*.0004?1:0;return r;
  }
  /* A foto num quadrado (as tiras dos lados ficam fora do quadro), menor, com cor média. v = pixel que existe na foto */
  function quadro(im,s,L){
    var e=Math.max(im.w,im.h),ox=(e-im.w)/2,oy=(e-im.h)/2,k=e/L,m=new Uint8Array(L*L),v=new Uint8Array(L*L),c=new Float32Array(L*L*3),D=new Uint8Array(L*L);
    for(var y=0;y<L;y++)for(var x=0;x<L;x++){
      var x0=Math.max(0,Math.floor(x*k-ox)),x1=Math.min(im.w,Math.max(Math.floor((x+1)*k-ox),Math.floor(x*k-ox)+1)),y0=Math.max(0,Math.floor(y*k-oy)),y1=Math.min(im.h,Math.max(Math.floor((y+1)*k-oy),Math.floor(y*k-oy)+1)),n=0,d=0,u=0,r=[0,0,0],o=y*L+x;
      for(var Y=y0;Y<y1;Y++)for(var X=x0;X<x1;X++){n++;var i=Y*im.w+X;if(s.d&&s.d[i])u++;if(s.m[i]){d++;for(var j=0;j<3;j++)r[j]+=im.rgba[i*4+j]}}
      if(!n)continue;v[o]=1;if(u*2>n)D[o]=1;if(d*2>=n){m[o]=1;for(j=0;j<3;j++)c[o*3+j]=r[j]/d/255}
    }
    return {m:m,v:v,c:c,d:D,b:caixa(m,L),L:L};
  }
  function caixa(m,L){var b=[L,-1,L,-1];for(var y=0;y<L;y++)for(var x=0;x<L;x++)if(m[y*L+x]){if(x<b[0])b[0]=x;if(x>b[1])b[1]=x;if(y<b[2])b[2]=y;if(y>b[3])b[3]=y}return b[1]<0?null:b}
  /* ---- modelo: malhas no mundo, com a peça de cada uma ---- */
  function malhas(root){
    var R=[];root.updateMatrixWorld(true);
    root.traverse(function(o){
      if(!o.isMesh||!o.geometry||!o.geometry.attributes.position)return;var m=Array.isArray(o.material)?o.material[0]:o.material;if(m.transparent&&m.opacity<.15)return;
      for(var q=o,k=null;q&&k==null;q=q.parent)k=q.userData.pkey;
      var g=o.geometry,P=g.attributes.position,n=P.count,W=new Float32Array(n*3),v=new THREE.Vector3(),K=m.vertexColors&&g.attributes.color,md=[1,1,1],im=m.map&&m.map.image;
      for(var i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);W[i*3]=v.x;W[i*3+1]=v.y;W[i*3+2]=v.z}
      if(im&&im.data){md=[0,0,0];var c=0;for(i=0;i<im.data.length;i+=4*97)if(im.data[i+3]>100){c++;for(var j=0;j<3;j++)md[j]+=Math.pow(im.data[i+j]/255,2.2)}md=md.map(function(x){return x/(c||1)})}
      R.push({k:k,P:W,I:g.index&&g.index.array,n:g.index?g.index.count:n,K:K&&K.array,cor:[0,1,2].map(function(j){var c='rgb'[j];return m.color[c]*md[j]+(m.emissive?m.emissive[c]*m.emissiveIntensity:0)})});
    });
    return R;
  }
  /* pontos espalhados pela superfície: desenhar 15 mil pontos é centenas de vezes mais barato que os triângulos, e a busca olha centenas de ângulos */
  function nuvem(L,quantos){
    var A=[],S=0,s=7,rnd=function(){s=s*16807%2147483647;return s/2147483647};
    L.forEach(function(m){var P=m.P,a=new Float64Array(Math.floor(m.n/3));for(var t=0;t<a.length;t++){var i=ix(m,t*3)*3,j=ix(m,t*3+1)*3,k=ix(m,t*3+2)*3,ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2];S+=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)||0;a[t]=S}A.push(a)});
    var P=new Float32Array(quantos*3),C=new Float32Array(quantos*3),q=0,mi=0,ti=0;
    for(;q<quantos;q++){
      var alvo=(q+rnd())/quantos*S;while(mi<A.length-1&&(!A[mi].length||A[mi][A[mi].length-1]<alvo)){mi++;ti=0}while(ti<A[mi].length-1&&A[mi][ti]<alvo)ti++;
      var m=L[mi],r=Math.sqrt(rnd()),w=rnd(),b=[1-r,r*(1-w),r*w],V3=[0,1,2].map(function(z){return ix(m,ti*3+z)}),nn,p=[0,1,2].map(function(z){return m.P[V3[0]*3+z]*b[0]+m.P[V3[1]*3+z]*b[1]+m.P[V3[2]*3+z]*b[2]});
      var e=[0,1,2].map(function(z){return m.P[V3[1]*3+z]-m.P[V3[0]*3+z]}),f=[0,1,2].map(function(z){return m.P[V3[2]*3+z]-m.P[V3[0]*3+z]});nn=(e[2]*f[0]-e[0]*f[2])/(Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])||1);
      for(var z=0;z<3;z++){P[q*3+z]=p[z];var c=m.cor[z]*(m.K?m.K[V3[0]*4+z]/255:1);C[q*3+z]=Math.pow(Math.min(1,c*(.75+.35*nn)),1/2.2)}
    }
    return {P:P,C:C,n:quantos};
  }
  function ix(m,i){return m.I?m.I[i]:i}
  /* projeta os pontos: x e y do quadro sem enquadrar (meia largura = 1) e a distância */
  function projeta(Q,mvp){
    var e=mvp.elements,n=Q.n,X=new Float32Array(n),Y=new Float32Array(n),D=new Float32Array(n),b=[1e9,-1e9,1e9,-1e9];
    for(var i=0;i<n;i++){var x=Q.P[i*3],y=Q.P[i*3+1],z=Q.P[i*3+2],w=e[3]*x+e[7]*y+e[11]*z+e[15];X[i]=(e[0]*x+e[4]*y+e[8]*z+e[12])/w;Y[i]=(e[1]*x+e[5]*y+e[9]*z+e[13])/w;D[i]=w;if(X[i]<b[0])b[0]=X[i];if(X[i]>b[1])b[1]=X[i];if(Y[i]<b[2])b[2]=Y[i];if(Y[i]>b[3])b[3]=Y[i]}
    return {X:X,Y:Y,D:D,b:b};
  }
  var gz=new Float32Array(MEIO*MEIO),gq=new Int32Array(MEIO*MEIO),g1=new Uint8Array(MEIO*MEIO),g2=new Uint8Array(MEIO*MEIO);
  function nota(Q,p,F,e,quer){
    var L=F.L,i,o,x,y,rt=(e[3]||0)*Math.PI/180,ec=e[0]*Math.cos(rt),es=e[0]*Math.sin(rt);gz.fill(1e9);gq.fill(-1);
    for(i=0;i<Q.n;i++){x=((p.X[i]*ec-p.Y[i]*es+e[1]+1)*L/2)|0;y=((1-p.X[i]*es-p.Y[i]*ec-e[2])*L/2)|0;if(x<0||y<0||x>=L||y>=L)continue;o=y*L+x;if(p.D[i]<gz[o]){gz[o]=p.D[i];gq[o]=i}}
    /* fecha os furos entre os pontos: engorda um e emagrece um */
    for(y=0;y<L;y++)for(x=0;x<L;x++){o=y*L+x;g1[o]=gq[o]>=0||x>0&&gq[o-1]>=0||x<L-1&&gq[o+1]>=0||y>0&&gq[o-L]>=0||y<L-1&&gq[o+L]>=0?1:0}
    for(y=0;y<L;y++)for(x=0;x<L;x++){o=y*L+x;g2[o]=gq[o]>=0||g1[o]&&(x===0||g1[o-1])&&(x===L-1||g1[o+1])&&(y===0||g1[o-L])&&(y===L-1||g1[o+L])?1:0}
    var a=0,u=0,k=0,sa=0,sb=0,saa=0,sbb=0,sab=0,cr=0;
    for(o=0;o<L*L;o++){if(!F.v[o])continue;var m=g2[o],r=F.m[o];if(m||r)u++;if(m&&r){a++;i=gq[o];if(i>=0){var R=F.c[o*3],G=F.c[o*3+1],B=F.c[o*3+2],s=Q.C[i*3],t=Q.C[i*3+1],v=Q.C[i*3+2],la=lum(R,G,B),lb=lum(s,t,v);k++;sa+=la;sb+=lb;saa+=la*la;sbb+=lb*lb;sab+=la*lb;cr+=Math.abs((R-la)-(s-lb))+Math.abs((B-la)-(v-lb))}}}
    if(!u)return {i:0,n:0};
    if(quer){var ax=0,ay=0,am=0;for(o=0;o<L*L;o++)if(g2[o]){am++;ax+=o%L+.5;ay+=((o/L)|0)+.5}quer.a=am;quer.x=ax/am/L*2-1;quer.y=1-ay/am/L*2}
    var cor=0;if(k>20){var va=saa/k-sa*sa/k/k,vb=sbb/k-sb*sb/k/k,cc=va>1e-5&&vb>1e-5?(sab/k-sa*sb/k/k)/Math.sqrt(va*vb):0;cor=.5*(cc+1)/2+.5*Math.exp(-3.5*cr/k)}
    return {i:a/u,n:a/u+.3*cor};
  }
  /* encaixa a caixa do modelo na da foto. Lado que encosta na borda da foto está cortado: não serve de apoio */
  function encaixe(F,b,corte){
    var L=F.L,r=F.b,x0=r[0]/L*2-1,x1=(r[1]+1)/L*2-1,y1=1-r[2]/L*2,y0=1-(r[3]+1)/L*2,sx=corte.e||corte.d,sy=corte.c||corte.b,kx=(x1-x0)/(b[1]-b[0]),ky=(y1-y0)/(b[3]-b[2]),z=sx&&sy?Math.max(kx,ky)*1.1:sx?ky:sy?kx:Math.sqrt(kx*ky);
    return [z,sx&&!corte.e?x0-z*b[0]:sx&&!corte.d?x1-z*b[1]:(x0+x1)/2-z*(b[0]+b[1])/2,sy&&!corte.b?y0-z*b[2]:sy&&!corte.c?y1-z*b[3]:(y0+y1)/2-z*(b[2]+b[3])/2];
  }
  function cortes(F){/* a silhueta encosta na borda da foto por um trecho largo */
    var L=F.L,r=F.b,v=[1e9,-1,1e9,-1],o,x,y,c={e:0,d:0,c:0,b:0};for(y=0;y<L;y++)for(x=0;x<L;x++)if(F.v[y*L+x]){v[0]=Math.min(v[0],x);v[1]=Math.max(v[1],x);v[2]=Math.min(v[2],y);v[3]=Math.max(v[3],y)}
    for(y=v[2];y<=v[3];y++){c.e+=F.m[y*L+v[0]];c.d+=F.m[y*L+v[1]]}for(x=v[0];x<=v[1];x++){c.c+=F.m[v[2]*L+x];c.b+=F.m[v[3]*L+x]}
    var mx=(r[1]-r[0]+1)*.06,my=(r[3]-r[2]+1)*.06;return {e:c.e>Math.max(2,my),d:c.d>Math.max(2,my),c:c.c>Math.max(2,mx),b:c.b>Math.max(2,mx)};
  }
  function acha(box,L,F,o,F2){
    var Q=nuvem(L,14000),corte=cortes(F),memo={},fixoG=o.giro!=null,fixoA=o.altura!=null,fixoL=o.lente!=null;
    var ra=0,rx=0,ry=0;F.m.forEach(function(v,q){if(v){ra++;rx+=q%N+.5;ry+=((q/N)|0)+.5}});rx=rx/ra/N*2-1;ry=1-ry/ra/N*2;var cortada=corte.e||corte.d||corte.c||corte.b;
    function gosto(c){return .012*Math.cos(c.giro*Math.PI/180)-.0015*Math.max(0,c.altura-22)-.005*Math.max(0,-4-c.altura)}/* empate: foto de costas, bem do alto ou de baixo do chão é rara */
    function mira(c){
      var k=V.camera(box,c),p=projeta(Q,k.mvp),q=encaixe(F,p.b,corte),m={},r=nota(Q,p,F,q,m),l=[],b={e:q,i:r.i,n:r.n};
      /* pela caixa só acerta se nada falta nem sobra: tenta também pelo centro e pela área, e com a foto cortada, outros tamanhos */
      if(cortada)[.72,.85,1.18,1.4].forEach(function(f){var z=q[0]*f;l.push([z,corte.e||corte.d?q[1]:q[1]+(q[0]-z)*(p.b[0]+p.b[1])/2,!corte.c?q[2]+(q[0]-z)*p.b[3]:!corte.b?q[2]+(q[0]-z)*p.b[2]:q[2]])});
      else if(m.a){var f=Math.sqrt(ra/m.a);[f,1,Math.sqrt(f)].forEach(function(f){l.push([q[0]*f,rx-(m.x-q[1])*f,ry-(m.y-q[2])*f])})}
      l.forEach(function(e){var s=nota(Q,p,F,e);if(s.n>b.n)b={e:e,i:s.i,n:s.n}});
      return {c:c,e:b.e,p:p,i:b.i,n:b.n+gosto(c)}}/* empate: foto de costas é rara */
    var passo=[.08,.04,.02,.01,.005];
    function ajeita(r){/* zoom e posição, com o ângulo parado */
      passo.forEach(function(d){for(var v=0;v<3;v++){var m=r;[[1+d,0,0],[1-d,0,0],[1,d,0],[1,-d,0],[1,0,d],[1,0,-d],[1,0,0,d*50],[1,0,0,-d*50]].forEach(function(t){var e=[r.e[0]*t[0],r.e[1]*t[0]+t[1],r.e[2]*t[0]+t[2],(r.e[3]||0)+(t[3]||0)];if(Math.abs(e[3])>15)return;var s=nota(Q,r.p,F,e),n=s.n+gosto(r.c)-.0012*Math.abs(e[3]);if(n>m.n)m={c:r.c,p:r.p,e:e,i:s.i,n:n}});if(m===r)break;r=m}});return r}
    var gs=fixoG?[+o.giro]:[],as=fixoA?[+o.altura]:[-8,6,20,38,60],l0=fixoL?+o.lente:30,R=[];if(!fixoG)for(var g=-180;g<180;g+=15)gs.push(g);
    gs.forEach(function(g){as.forEach(function(a){R.push(mira({giro:g,altura:a,lente:l0}))})});R.sort(function(a,b){return b.n-a.n});
    /* lugares diferentes, não cinco vizinhos do mesmo */
    var top=[];R.forEach(function(r){if(top.length<(fixoG&&fixoA?1:6)&&!top.some(function(t){return Math.abs(((t.c.giro-r.c.giro)%360+540)%360-180)<25&&Math.abs(t.c.altura-r.c.altura)<18}))top.push(r)});
    top=top.map(ajeita);
    function desce(r,passos){passos.forEach(function(d){for(var v=0;v<4;v++){var m=r;[[d,0],[-d,0],[0,d],[0,-d]].forEach(function(t){if(fixoG&&t[0]||fixoA&&t[1])return;var a=r.c.altura+t[1];if(a<-35||a>89)return;var s=mira({giro:r.c.giro+t[0],altura:a,lente:r.c.lente});s=ajeita(s);if(s.n>m.n)m=s});if(m===r)break;r=m}});return r}
    top=top.map(function(r){return desce(r,[8,4])}).sort(function(a,b){return b.n-a.n}).slice(0,2);
    if(!fixoL)top=top.map(function(r){[14,48].forEach(function(l){var s=ajeita(mira({giro:r.c.giro,altura:r.c.altura,lente:l}));if(s.n>r.n+.004)r=s});return r});
    top=top.map(function(r){return desce(r,[4,2,1])}).sort(function(a,b){return b.n-a.n});
    /* acabamento na grade fina: em coisa estreita, tipo espada, um quadradinho da grossa já é erro */
    var r=top[0];Q=nuvem(L,48000);F=F2;passo=[.01,.005,.0025];
    var de=function(c,e){var p=projeta(Q,V.camera(box,c).mvp),s=nota(Q,p,F,e);return ajeita({c:c,e:e,p:p,i:s.i,n:s.n+gosto(c)-.0012*Math.abs(e[3]||0)})};r=de(r.c,r.e);
    [2,1].forEach(function(d){for(var v=0;v<3;v++){var m=r;[[d,0],[-d,0],[0,d],[0,-d]].forEach(function(t){if(fixoG&&t[0]||fixoA&&t[1])return;var s=de({giro:r.c.giro+t[0],altura:r.c.altura+t[1],lente:r.c.lente},r.e);if(s.n>m.n)m=s});if(m===r)break;r=m}});
    if(!fixoL)[.75,1.3].forEach(function(k){var s=de({giro:r.c.giro,altura:r.c.altura,lente:Math.max(8,Math.min(60,Math.round(r.c.lente*k)))},r.e);if(s.n>r.n+.002)r=s});
    return r;
  }
  /* peça que aparece em cada pixel */
  function pecas(L,mvp,w){
    var Z=new Float32Array(w*w).fill(1e9),id=new Int16Array(w*w).fill(-1),e=mvp.elements;
    L.forEach(function(m,q){
      var n=m.P.length/3,X=new Float32Array(n),Y=new Float32Array(n),D=new Float32Array(n),P=m.P;for(var i=0;i<n;i++){var x=P[i*3],y=P[i*3+1],z=P[i*3+2],k=e[3]*x+e[7]*y+e[11]*z+e[15];X[i]=((e[0]*x+e[4]*y+e[8]*z+e[12])/k+1)*w/2;Y[i]=(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/k)*w/2;D[i]=k}
      for(var t=0;t+2<m.n;t+=3){var a=ix(m,t),b=ix(m,t+1),c=ix(m,t+2),ar=(X[b]-X[a])*(Y[c]-Y[a])-(X[c]-X[a])*(Y[b]-Y[a]);if(!ar)continue;
        var x0=Math.max(0,Math.ceil(Math.min(X[a],X[b],X[c])-.5)),x1=Math.min(w-1,Math.floor(Math.max(X[a],X[b],X[c])-.5)),y0=Math.max(0,Math.ceil(Math.min(Y[a],Y[b],Y[c])-.5)),y1=Math.min(w-1,Math.floor(Math.max(Y[a],Y[b],Y[c])-.5));
        for(var py=y0;py<=y1;py++)for(var px=x0;px<=x1;px++){var sx=px+.5,sy=py+.5,u=((X[b]-sx)*(Y[c]-sy)-(X[c]-sx)*(Y[b]-sy))/ar,v=((X[c]-sx)*(Y[a]-sy)-(X[a]-sx)*(Y[c]-sy))/ar,s=1-u-v;if(u<0||v<0||s<0)continue;var d=u*D[a]+v*D[b]+s*D[c],o=py*w+px;if(d<Z[o]){Z[o]=d;id[o]=q}}}
    });
    return id;
  }
  function abre(m,L,r){/* tira tira fina: contorno desalinhado por pouco não é diferença */
    var f=function(m,q){var s=new Uint8Array(L*L);for(var y=0;y<L;y++)for(var x=0;x<L;x++){var v=q;for(var j=-r;j<=r&&v===q;j++)for(var i=-r;i<=r;i++){if(i*i+j*j>r*r+1)continue;var X=x+i,Y=y+j,k=X<0||Y<0||X>=L||Y>=L?0:m[Y*L+X];if(k!==q){v=1-q;break}}s[y*L+x]=v}return s};
    return f(f(m,1),0);
  }
  function manchas(m,L){
    var id=new Uint8Array(L*L),R=[];for(var i=0;i<L*L;i++)if(m[i]&&!id[i]){var f=[i],k=0;id[i]=1;while(k<f.length){var a=f[k++],x=a%L;[x>0?a-1:-1,x<L-1?a+1:-1,a-L,a+L].forEach(function(b){if(b>=0&&b<L*L&&m[b]&&!id[b]){id[b]=1;f.push(b)}})}R.push(f)}return R.sort(function(a,b){return b.length-a.length});
  }
  /* o: {nome(pkey) -> endereço da peça, giro, altura, lente (se já souber), lado} */
  function comparar(root,foto,o){
    o=o||{};var t=512,s=silhueta(foto),box=new THREE.Box3().setFromObject(root);if(box.isEmpty())return null;
    var L=malhas(root),r=null,F=null,D=[],sem=null,aviso='',cam={giro:o.giro!=null?+o.giro:30,altura:o.altura!=null?+o.altura:15,lente:o.lente!=null?+o.lente:30},enq=null,G=null,id=null;
    if(!s.ok)aviso='Não consegui separar o objeto do fundo da foto, então não medi nada: compare no olho. Foto com fundo liso ou transparente resolve.'+(o.giro==null?' Diga o "giro" e a "altura" pra eu usar o ângulo dela.':'');
    else{
      F=quadro(foto,s,N);var F2=quadro(foto,s,MEIO);[F,F2].forEach(function(f){f.d.forEach(function(d,q){if(d)f.v[q]=0})});r=acha(box,L,F,o,F2);cam={giro:Math.round(((r.c.giro+180)%360+360)%360-180),altura:Math.round(r.c.altura),lente:r.c.lente,inclina:Math.round((r.e[3]||0)*2)/2};if(cam.giro===-180)cam.giro=180;enq=r.e;
      G=quadro(foto,s,FINO);var k=V.camera(box,r.c),l=FINO,i;id=pecas(L,V.enquadra(k.mvp,enq),l);
      manchas(G.d,l).forEach(function(f){var c=0;f.forEach(function(q){if(id[q]>=0)c++});if(c*2<f.length)f.forEach(function(q){G.m[q]=0})});
      var fa=new Uint8Array(l*l),so=new Uint8Array(l*l),a=0,u=0,mod=[l,-1,l,-1];for(i=0;i<l*l;i++){if(!G.v[i])continue;var q=id[i]>=0,f=G.m[i];if(q||f)u++;if(q&&f)a++;fa[i]=f&&!q?1:0;so[i]=q&&!f?1:0}
      sem=Math.round(a/u*1000)/10;
      var ar=0;for(i=0;i<l*l;i++)ar+=G.m[i];var cmpx=2*k.dist*Math.tan(r.c.lente*Math.PI/360)/enq[0]/l*100,gr=Math.max(1,Math.round(l/110)),cx=G.b;
      [['falta',fa],['sobra',so]].forEach(function(T){manchas(abre(T[1],l,gr),l).forEach(function(f){
        if(f.length<ar*.006)return;var b=[l,-1,l,-1],C={};f.forEach(function(p){var x=p%l,y=(p/l)|0;b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],y);b[3]=Math.max(b[3],y);
          if(T[0]==='sobra')C[id[p]]=(C[id[p]]||0)+1;else for(var d=1;d<9;d++)[[d,0],[-d,0],[0,d],[0,-d]].forEach(function(v){var X=x+v[0],Y=y+v[1];if(X>=0&&Y>=0&&X<l&&Y<l&&id[Y*l+X]>=0)C[id[Y*l+X]]=(C[id[Y*l+X]]||0)+1/d})});
        /* várias malhas podem ser da mesma peça */
        var N2={};Object.keys(C).forEach(function(q){var m=q>=0&&L[q].k,n=m!=null&&m!==false?(o.nome?o.nome(m):m)||'':'';N2[n]=(N2[n]||0)+C[q]});
        var px=(b[0]+b[1])/2,py=(b[2]+b[3])/2,fx=(px-cx[0])/(cx[1]-cx[0]+1),fy=(py-cx[2])/(cx[3]-cx[2]+1);
        D.push({tipo:T[0],peca:Object.keys(N2).sort(function(a,b){return N2[b]-N2[a]})[0]||null,area:Math.round(f.length/ar*1000)/10,cm:[+((b[1]-b[0]+1)*cmpx).toPrecision(2),+((b[3]-b[2]+1)*cmpx).toPrecision(2)],lugar:(fy<.34?'em cima':fy>.66?'embaixo':'no meio')+(fx<.36?', à esquerda da foto':fx>.64?', à direita da foto':', no centro'),caixa:b.map(function(v){return v/l})});
      })});
      /* o que falta e o que sobra com o mesmo formato, um perto do outro: é a mesma peça fora do lugar */
      D.sort(function(a,b){return b.area-a.area});
      D.filter(function(d){return d.tipo==='falta'}).forEach(function(f){
        var par=D.filter(function(s){if(s.tipo!=='sobra'||s.usado)return false;var par2=function(a,b,q){return a/b<q&&b/a<q},dx=(f.caixa[0]+f.caixa[1]-s.caixa[0]-s.caixa[1])/2,dy=(f.caixa[2]+f.caixa[3]-s.caixa[2]-s.caixa[3])/2,g=Math.max(s.caixa[1]-s.caixa[0],s.caixa[3]-s.caixa[2]);return par2(f.area,s.area,2)&&par2(f.cm[0],s.cm[0],1.6)&&par2(f.cm[1],s.cm[1],1.6)&&Math.hypot(dx,dy)<g*1.6})[0];
        if(!par||!par.peca)return;par.usado=f.usado=true;var cm=function(i){return +(((f.caixa[i]+f.caixa[i+1])-(par.caixa[i]+par.caixa[i+1]))/2*l*cmpx).toPrecision(2)};
        D.push({tipo:'fora do lugar',peca:par.peca,area:Math.round((f.area+par.area)*10)/10,cm:par.cm,mover:[cm(0),-cm(2)],lugar:par.lugar,caixa:par.caixa});
      });
      D=D.filter(function(d){return !d.usado}).sort(function(a,b){return b.area-a.area}).slice(0,8);
    }
    /* folha: FOTO, MODELO e DIFERENCA lado a lado */
    var W=t*3,px=new Uint8Array(W*t*4).fill(255),e=Math.max(foto.w,foto.h),kk=e/t,mo=V.cena(root,{lado:t,giro:r?r.c.giro:cam.giro,altura:r?r.c.altura:cam.altura,lente:cam.lente,enquadre:enq||undefined}),x,y,j;
    for(y=0;y<t;y++)for(x=0;x<t;x++){
      var X0=Math.floor(x*kk-(e-foto.w)/2),Y0=Math.floor(y*kk-(e-foto.h)/2),dn=X0>=0&&Y0>=0&&X0<foto.w&&Y0<foto.h,c=[74,82,94],n=0,ac=[0,0,0],sp=Math.max(1,Math.floor(kk)),o1=(y*W+x)*4,o2=(y*W+t+x)*4,o3=(y*W+t*2+x)*4;
      if(dn){for(var yy=0;yy<sp;yy++)for(var xx=0;xx<sp;xx++){var qx=Math.min(foto.w-1,X0+xx),qy=Math.min(foto.h-1,Y0+yy),qo=(qy*foto.w+qx)*4,al=foto.rgba[qo+3]/255;n++;for(j=0;j<3;j++)ac[j]+=foto.rgba[qo+j]*al+c[j]*(1-al)}c=ac.map(function(v){return v/n})}
      for(j=0;j<3;j++){px[o1+j]=c[j];px[o2+j]=mo.rgba[(y*t+x)*4+j]}
      if(G){var g=((y*FINO/t)|0)*FINO+((x*FINO/t)|0),q1=id[g]>=0,f1=G.m[g],cz=dn?lum(c[0],c[1],c[2]):60,z=!G.v[g]?q1?[88,92,100]:[60,64,72]:q1&&f1?[90+cz*.4,100+cz*.4,96+cz*.4]:f1?[232,64,48]:q1?[52,120,240]:[36+cz*.12,38+cz*.12,44+cz*.12];for(j=0;j<3;j++)px[o3+j]=z[j]}
      else for(j=0;j<3;j++)px[o3+j]=c[j]*.5+mo.rgba[(y*t+x)*4+j]*.5;
      if(x===0){for(j=0;j<3;j++)px[o2+j]=px[o3+j]=130}
    }
    var esc=function(tx,x0){V.escrever(px,W,tx,x0+11,11,2,[0,0,0]);V.escrever(px,W,tx,x0+10,10,2,[255,255,255])};esc('FOTO',0);esc('MODELO',t);esc(sem==null?'SOBREPOSTO':String(sem).replace('.',',')+'%',t*2);if(sem!=null){V.escrever(px,W,'FALTA',t*2+10,t-46,2,[255,110,90]);V.escrever(px,W,'SOBRA',t*2+10,t-26,2,[120,170,255])}
    return {semelhanca:sem,camera:cam,diferencas:D,aviso:aviso,fundo:s.fundo,largura:W,altura:t,rgba:px};
  }
  /* o que a IA lê junto da imagem */
  function texto(r){
    if(r.semelhanca==null)return r.aviso;
    return 'Silhueta '+String(r.semelhanca).replace('.',',')+'% igual à da foto (câmera: giro '+r.camera.giro+', altura '+r.camera.altura+', lente '+r.camera.lente+(Math.abs(r.camera.inclina)>=1?', foto tombada '+Math.abs(r.camera.inclina)+'° pra '+(r.camera.inclina>0?'esquerda':'direita'):'')+').\n'+(r.diferencas.length?r.diferencas.map(function(d){if(d.tipo==='fora do lugar'){var mv=[Math.abs(d.mover[0])>=1.5?'uns '+Math.abs(d.mover[0])+' cm pra '+(d.mover[0]>0?'direita':'esquerda')+' da foto':'',Math.abs(d.mover[1])>=1.5?'uns '+Math.abs(d.mover[1])+' cm pra '+(d.mover[1]>0?'cima':'baixo'):''].filter(Boolean).join(' e ');return '- FORA DO LUGAR "'+d.peca+'", '+d.lugar+': mova '+(mv||'um pouco')}return '- '+(d.tipo==='falta'?'FALTA modelo':'SOBRA modelo')+(d.peca?(d.tipo==='falta'?' perto de "':' em "')+d.peca+'"':'')+', '+d.lugar+': '+String(d.area).replace('.',',')+'% da figura, uns '+d.cm[0]+' x '+d.cm[1]+' cm'}).join('\n'):'Nenhuma diferença grande no contorno. Confira o que a silhueta não mostra: cor, rosto, detalhe por dentro.');
  }
  return {comparar:comparar,silhueta:silhueta,texto:texto};
}
return {criar:criar};
});
