/* Monta o que a IA precisa saber pra escrever uma spec. O texto mora em guia/*.md (npm run guia passa pra temas.js); aqui fica só a montagem. */
(function(raiz,f){if(typeof module==='object'&&module.exports)module.exports=f(require('./temas.js'));else raiz.BigornaGuia=f(raiz.BigornaTemas)})(typeof self!=='undefined'?self:this,function(D){
'use strict';
var BASE=D.base,TODOS=D.temas;
var TEMAS=TODOS.map(function(t){return {id:t.id,nome:t.nome,para:t.para,receita:!!t.receita,pecas:nomesDe(t)}});
function nomesDe(t){return t.pecas.concat(t.operadores).map(function(p){return p.nome}).concat(t.usa)}
/* Nada, lista vazia ou "tudo" = todos. A ordem é sempre a dos arquivos, não a do clique. */
function escolhe(temas){
  var l=[].concat(temas||[]);
  l.forEach(function(id){if(id!=='tudo'&&!TODOS.some(function(t){return t.id===id}))throw new Error('Não existe o tema "'+id+'". Tem: '+TODOS.map(function(t){return t.id}).join(', ')+' e tudo.')});
  return !l.length||l.indexOf('tudo')>=0?TODOS:TODOS.filter(function(t){return l.indexOf(t.id)>=0});
}
function linhas(l){return l.filter(Boolean).join('\n')+'\n'}
function criar(M){
var PAL=M.PAL;
function encaixa(s){return s.replace('{{expressoes}}',Object.keys(M.EXPR).join(', ')).replace('{{formas}}',M.HUM_FORMAS.join(', ')).replace('{{formas_anime}}',M.ANIME_FORMAS.join(', '))}
/* Peças ou operadores dos temas escolhidos, mais os que eles pegam emprestado ("usa") */
function itens(campo,temas){
  var quer={};temas.forEach(function(t){nomesDe(t).forEach(function(n){quer[n]=1})});
  return [].concat.apply([],TODOS.map(function(t){return t[campo]})).filter(function(p){return quer[p.nome]}).map(function(p){return p.texto});
}
function kit(temas){
  var t=escolhe(temas);
  return encaixa(linhas([BASE['Peças']].concat(itens('pecas',t),BASE.Operadores,itens('operadores',t),BASE.Acabamento,BASE.Material,BASE.Campos)));
}
function regras(temas){return linhas([BASE.Regras].concat(escolhe(temas).map(function(t){return t.regras})))}
/* Receita e índice só com tema escolhido: quem leva tudo não precisa do índice, e não se sabe qual receita vale. */
function receita(temas){
  var t=escolhe(temas);if(t===TODOS)return '';
  return t.filter(function(x){return x.receita}).map(function(x){return '\nRECEITA DE '+x.nome.toUpperCase()+' (a ordem que já deu certo):\n'+x.receita+'\n'}).join('');
}
function indice(temas){
  var t=escolhe(temas);if(t===TODOS)return '';
  var tem=[].concat.apply([],t.map(nomesDe)),l=[];
  TODOS.forEach(function(x){x.pecas.concat(x.operadores).forEach(function(p){if(tem.indexOf(p.nome)<0)l.push('- "'+p.nome+'" ('+x.id+'): '+p.resumo)})});
  return l.length?'\nTAMBÉM EXISTEM (nome, tema, pra que serve). Se precisar de uma, não chute os campos: peça o tema dela antes.\n'+l.join('\n')+'\n':'';
}
var KIT=kit(),RULES=regras();
var PATCH='Responda SÓ com JSON contendo o que MUDA. Nunca repita peça nem campo que já está certo:\n'
+'{"diferencas":["até 6, curtas, as maiores primeiro"],"nota":0-10 (fidelidade ANTES da correção),"pronto":true só se já está fiel,"mudar":{"funil":{"pos":[0,1.8,0]},"rolo/eixo":{"tamanho":[0.09,0.84],"chanfro":null}},"remover":["cano"],"adicionar":[{"em":"rolo","partes":[{peça completa}]}],"materiais":{"novo":{"cor":"#RRGGBB"}}}\n'
+'- Endereço é o nome da peça; filho de grupo é "grupo/filho".\n- "mudar": só os campos alterados, cada um com o valor novo inteiro; null apaga o campo.\n- "em": endereço do grupo; "" é a raiz. Omita as chaves que ficarem vazias.\n- "animacoes":{"nome":[lista completa dessa animação]} só se o movimento mudar.\n';
function palText(){return Object.keys(PAL).map(function(k){return k+' '+PAL[k]}).join(', ')}
/* O manual sem o pedido em volta: paleta, kit, regras, receita e índice */
function manual(temas){return 'Paleta de materiais: '+palText()+'.\n\n'+kit(temas)+'\n'+regras(temas)+receita(temas)+indice(temas)}
/* Só a base, pra quem ainda não disse o tema: o que existe em cada um */
function apresenta(){
  return 'Isto é só a BASE, o que todo modelo usa. Antes de montar, chame de novo com o tema do modelo (vale mais de um), que traz as peças próprias dele:\n'
  +TEMAS.map(function(t){return '- "'+t.id+'"'+(t.receita?' (com receita)':'')+': '+t.para+'. Traz '+t.pecas.join(', ')}).join('\n')
  +'\n- "tudo": o guia inteiro, sem receita\n\nPaleta de materiais: '+palText()+'.\n\n'+encaixa(linhas([BASE['Peças'],BASE.Operadores,BASE.Acabamento,BASE.Material,BASE.Campos]))+'\n'+BASE.Regras+'\n';
}
function guideText(temas){
  return 'Você é um modelador 3D. Vou te mostrar imagens de referência de UM objeto (qualquer coisa: mecânico, natural, construção, veículo, mobília, cenário...) e você devolve a spec JSON que reconstrói esse objeto com o kit de peças abaixo. Esse kit é tudo que você pode usar.\n\n'
  +'O QUE EU QUERO:\n[OPCIONAL: nome, tamanho aproximado em metros, o que não pode errar. Se houver imagens, elas mandam.]\n\n'
  +manual(temas)
  +'\nPrimeiro meça nas imagens as proporções largura:altura:profundidade e liste as partes que você enxerga. Depois monte.\n'
  +'Responda SÓ com um bloco JSON, sem explicação, neste formato (exemplo de formato, não de conteúdo):\n'
  +'{"analise":{"proporcao_LxAxP":[x,y,z],"partes_vistas":["..."]},"nome":"nome_do_objeto","materiais":{"meu_material":{"cor":"#8A5A33","rugosidade":0.8}},"partes":[\n'
  +' {"nome":"base","tipo":"caixa","tamanho":[1,0.2,1],"pos":[0,0.1,0],"material":"meu_material","chanfro":0.02},\n'
  +' {"nome":"coluna","tipo":"cilindro","tamanho":[0.1,0.8],"pos":[0,0.6,0],"material":{"base":"metal","cor":"#A17B45"},"lados":16},\n'
  +' {"nome":"pedras","tipo":"grupo","pos":[0.5,0,0.3],"material":"pedra","partes":[{"nome":"pedra_a","tipo":"rocha","tamanho":[0.25,0.15,0.2],"pos":[0,0.08,0],"semente":4},{"nome":"pedra_b","tipo":"rocha","tamanho":[0.12,0.08,0.1],"pos":[0.25,0.04,0.1],"semente":9}]}\n'
  +']}';
}
return {KIT:KIT,RULES:RULES,PATCH:PATCH,TEMAS:TEMAS,palText:palText,manual:manual,apresenta:apresenta,guideText:guideText};
}
return {criar:criar,TEMAS:TEMAS};
});
