/* Confere uma spec sem gerar arquivo: o que está errado, solto, enterrado ou com tamanho sem sentido. */
(function(raiz,f){if(typeof module==='object'&&module.exports)module.exports=f();else raiz.BigornaValidar=f()})(typeof self!=='undefined'?self:this,function(){
'use strict';
function criar(THREE,M){
  var m2=function(v){return (Math.round(v*100)/100).toString().replace('.',',')};
  /* Cada cópia de cada peça que desenha algo, com a caixa exata no mundo (antes de o motor subir o modelo pro chão) */
  function pecas(spec,root){
    var r=[],y=root.position.y;root.updateMatrixWorld(true);
    root.traverse(function(o){
      if(o.userData.pkey==null)return;var n=M.nodeRef(spec,o.userData.pkey.split('.').map(Number)).n;if(!n||n.tipo==='grupo')return;
      var b=new THREE.Box3().setFromObject(o);if(b.isEmpty())return;b.min.y-=y;b.max.y-=y;r.push({n:n,o:o,b:b,end:M.addrOf(spec,n)});
    });
    return r;
  }
  function resumo(spec,root){
    var b=new THREE.Box3().setFromObject(root),s=b.isEmpty()?new THREE.Vector3():b.getSize(new THREE.Vector3()),folhas=0,malhas=0;
    (function w(l){(l||[]).forEach(function(p){if(p&&p.tipo==='grupo')w(p.partes);else if(p)folhas++})})(spec.partes);root.traverse(function(o){if(o.isMesh)malhas++});
    /* onde ficam as partes do corpo, nas coordenadas de quem é irmão dele: é por aqui que se encaixa roupa, cabelo e o que ele segura */
    var HU=[];root.traverse(function(o){var q=o.userData.pontos;if(!q||o.userData.rep)return;o.updateMatrix();var r={peca:M.addrOf(spec,M.nodeRef(spec,o.userData.pkey.split('.').map(Number)).n)};Object.keys(q).forEach(function(k){r[k]=Array.isArray(q[k])?new THREE.Vector3(q[k][0],q[k][1],q[k][2]).applyMatrix4(o.matrix).toArray().map(function(v){return +v.toFixed(3)}):q[k]});HU.push(r)});
    var R={nome:spec.nome||'modelo',pecas:folhas,malhas:malhas,triangulos:M.countTris(root),dimensoes_m:{largura:+s.x.toFixed(3),altura:+s.y.toFixed(3),profundidade:+s.z.toFixed(3)},animacoes:Object.keys(spec.animacoes||{})};if(HU.length)R.humanos=HU;return R;
  }
  /* avisos = o que o motor reclamou ao montar; erro = algo que some ou sai trocado; aviso = pode ser de propósito */
  function validar(spec,root,avisos){
    var out=[],add=function(nivel,texto,peca){var p={nivel:nivel,texto:texto};if(peca)p.peca=peca;out.push(p)},poucos=function(l,fn){l.slice(0,10).forEach(fn);if(l.length>10)add('aviso','e mais '+(l.length-10)+' no mesmo caso.')};
    (avisos||[]).forEach(function(a){if(a.indexOf('Subi o modelo')!==0)add(/ignorad|não conheço|não existe|inválid/.test(a)?'erro':'aviso',a)});
    var P=pecas(spec,root);if(!P.length){add('erro','Nenhuma peça foi desenhada.');return out}
    var all=new THREE.Box3();P.forEach(function(p){all.union(p.b)});var S=all.getSize(new THREE.Vector3()),big=Math.max(S.x,S.y,S.z),tol=Math.max(.004,big*.004);
    if(big>50)add('erro','O modelo tem '+m2(big)+' m. As medidas são em metros: confere a escala.');
    if(big<.02)add('erro','O modelo tem só '+m2(big*1000)+' mm. As medidas são em metros: confere a escala.');
    (function w(l,a){(l||[]).forEach(function(n){
      if(!n)return;var e=[].concat(n.escala==null?1:n.escala).map(Number);
      if(e.some(function(v){return !(Math.abs(v)>=.01&&Math.abs(v)<=100)}))add('erro','Escala '+JSON.stringify(n.escala)+' não faz sentido.',a+n.nome);
      w(n.partes,a+n.nome+'/');
    })})(spec.partes,'');
    var vistos={},uma=function(l){return l.filter(function(p){if(vistos[p.end])return false;vistos[p.end]=1;return true})};
    /* chão */
    var baixo=uma(P.filter(function(p){return p.b.max.y<-tol}));
    poucos(baixo,function(p){add('aviso','Está inteira abaixo do chão (topo em y='+m2(p.b.max.y)+').',p.end)});
    if(!baixo.length&&all.min.y<-Math.max(.02,tol))add('aviso','O modelo entra '+m2(-all.min.y)+' m no chão. Na exportação ele sobe sozinho, mas confere as posições.');
    if(all.min.y>Math.max(.02,tol))add('aviso','O modelo começa '+m2(all.min.y)+' m acima do chão. Na exportação ele desce sozinho.');
    /* soltas: grupos de peças que se encostam; quem não alcança o maior conjunto está no ar */
    if(P.length<=2500){
      var pai=P.map(function(_,i){return i}),raiz=function(i){while(pai[i]!==i)i=pai[i]=pai[pai[i]];return i},perto=P.map(function(p){return p.b.clone().expandByScalar(tol)});
      for(var i=0;i<P.length;i++)for(var j=i+1;j<P.length;j++)if(perto[i].intersectsBox(P[j].b))pai[raiz(i)]=raiz(j);
      var chao=all.min.y+tol,ok={},vol={};P.forEach(function(p,i){var r=raiz(i);if(p.b.min.y<=chao)ok[r]=1;vol[r]=(vol[r]||0)+1});
      var fixas=P.filter(function(_,i){return ok[raiz(i)]}),dist=function(p,l){return Math.min.apply(null,l.map(function(f){var g=['x','y','z'].map(function(a){return Math.max(0,f.b.min[a]-p.b.max[a],p.b.min[a]-f.b.max[a])});return Math.hypot(g[0],g[1],g[2])}))};vistos={};
      poucos(uma(P.filter(function(_,i){return !ok[raiz(i)]})),function(p){add('aviso','Está flutuando, a '+m2(dist(p,fixas))+' m do resto do modelo.',p.end)});
      /* soltas no chão: um conjunto pequeno perto do principal costuma ser peça que devia estar presa (clipe longe do crachá); dois móveis do mesmo porte não */
      var cj={};P.forEach(function(p,i){var r=raiz(i);if(!ok[r])return;(cj[r]=cj[r]||{r:r,b:new THREE.Box3(),l:[]}).b.union(p.b);cj[r].l.push(p)});
      var tam=function(c){var s=c.b.getSize(new THREE.Vector3());return Math.max(s.x,s.y,s.z)},lc=Object.keys(cj).map(function(k){return cj[k]}).sort(function(a,b){return tam(b)-tam(a)});
      if(lc.length>1){var pri=lc[0],tp=tam(pri);vistos={};
        poucos(uma(lc.slice(1).filter(function(c){return tam(c)<tp*.25&&dist({b:c.b},pri.l)<tp}).map(function(c){return c.l[0]})),function(p){add('aviso','Está solta no chão, a '+m2(dist(p,pri.l))+' m do resto do modelo, sem encostar em nada.',p.end)});
      }
    }
    /* escondidas: inteiras dentro de uma caixa maciça e reta */
    var cx=P.filter(function(p){
      if(p.n.tipo&&p.n.tipo!=='caixa'||p.n.cortar||p.n.intersectar||!p.o.isMesh||p.o.material.transparent)return false;
      var t=(p.n.tamanho||[]).map(Number),s=p.b.getSize(new THREE.Vector3()),v=Math.abs(p.o.matrixWorld.determinant())*(t[0]||.1)*(t[1]||.1)*(t[2]||.1);return Math.abs(s.x*s.y*s.z-v)<v*.02;
    });vistos={};
    if(P.length<=2500)poucos(uma(P.filter(function(p){return p.dentro=cx.filter(function(c){return c.o!==p.o&&c.b.clone().expandByScalar(-.001).containsBox(p.b)})[0]})),function(p){add('aviso','Está toda dentro de "'+p.dentro.end+'" e não aparece.',p.end)});
    var t=M.countTris(root)-(root.userData.trisSombra||0)/* a divisão da sombra não conta contra quem modelou */,orc=Math.max(500,Number(spec.orcamento_triangulos)||8000);if(t>orc)add('aviso','São '+t.toLocaleString('pt-BR')+' triângulos; o alvo é até '+orc.toLocaleString('pt-BR')+' (ajuste com "orcamento_triangulos" na raiz se o jogo aguentar).');
    return out;
  }
  return {validar:validar,resumo:resumo};
}
return {criar:criar};
});
