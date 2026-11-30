// Ficheiro: servidor/email/paginacaoAnexoAgendaIS.ts
// Paginação do anexo em PDF do e-mail "IS agendadas" (A4 paisagem). O HTML do anexo (templateAnexoAgendaIS.ts) não tem
// JavaScript: este script é injetado pelo servidor no Chromium (htmlParaPdf › `script`) antes de gerar o PDF e refaz o
// layout em páginas de 210 mm medindo as linhas já com a fonte carregada:
//  • margens de 12 mm em cima e embaixo em TODAS as páginas (o @page fica com margem 0);
//  • o cabeçalho do hospital e o título só na 1ª página do bloco; o cabeçalho da tabela se repete nas demais;
//  • a barra cinza do rodapé fica COLADA no fim da última página do bloco, mesmo que as linhas não a preencham;
//    se as linhas da última página não deixam espaço para a barra, as últimas linhas passam para uma página nova;
//  • com mais de uma página no arquivo, cada uma é numerada "1 - 3", "2 - 3", "3 - 3" (embaixo, à direita).
// O texto abaixo é código de navegador (sem tipos e sem chaves duplas). `distribuirLinhas` é pura: os testes a executam
// no Node (utils/__tests__/paginacaoAnexoAgendaIS.test.ts); no Chromium, `window.__paginarAnexo()` refaz o documento.
export const SCRIPT_PAGINACAO_ANEXO_AGENDA_IS = `
function distribuirLinhas(alturas, c) {
  var paginas = [[]];
  var y = c.inicio1;
  for (var i = 0; i < alturas.length; i++) {
    var atual = paginas[paginas.length - 1];
    if (y + alturas[i] > c.limite && atual.length > 0) { paginas.push([]); y = c.inicioN; atual = paginas[paginas.length - 1]; }
    atual.push(i);
    y += alturas[i];
  }
  // A última página também precisa de espaço para a barra do rodapé: o que não couber vai para uma página nova.
  var seguro = 0;
  while (seguro++ < 1000) {
    var ult = paginas[paginas.length - 1];
    var yy = paginas.length === 1 ? c.inicio1 : c.inicioN;
    var corte = ult.length;
    for (var k = 0; k < ult.length; k++) {
      yy += alturas[ult[k]];
      if (yy > c.limiteUltima && k > 0) { corte = k; break; }
    }
    if (corte >= ult.length) break;
    paginas[paginas.length - 1] = ult.slice(0, corte);
    paginas.push(ult.slice(corte));
  }
  return paginas;
}

function paginarAnexo() {
  var MM = 96 / 25.4;
  var ALT = 209.8 * MM;
  var M = 12 * MM;
  var FOLGA = 3;
  var grupos = Array.prototype.slice.call(document.querySelectorAll('section.page'));
  grupos.forEach(function (g) {
    var cab = g.querySelector('[data-cab]');
    var tit = g.querySelector('[data-titulo]');
    var tab = g.querySelector('table[data-lista]');
    var barra = g.querySelector('[data-barra]');
    var linhas = Array.prototype.slice.call(tab.tBodies[0].rows);
    barra.style.margin = '0';
    barra.style.paddingTop = '0';
    var altLinhas = linhas.map(function (r) { return r.getBoundingClientRect().height; });
    var altTh = tab.tHead.getBoundingClientRect().height;
    var altTopo = tab.getBoundingClientRect().top - cab.getBoundingClientRect().top;
    var altBarra = barra.getBoundingClientRect().height;
    var paginas = distribuirLinhas(altLinhas, {
      inicio1: M + altTopo + altTh,
      inicioN: M + altTh,
      limite: ALT - M - FOLGA,
      limiteUltima: ALT - altBarra - 6 * MM
    });
    var fragmentos = paginas.map(function (idxs, n) {
      var pagina = document.createElement('div');
      pagina.className = 'pagina';
      pagina.style.cssText = 'position:relative;width:297mm;height:209.8mm;box-sizing:border-box;padding:12mm 12mm 0 12mm;overflow:hidden;break-after:page;background:#ffffff';
      if (n === 0) { pagina.appendChild(cab); pagina.appendChild(tit); }
      var t = n === 0 ? tab : tab.cloneNode(false);
      if (n > 0) {
        t.appendChild(tab.tHead.cloneNode(true));
        t.appendChild(document.createElement('tbody'));
      }
      idxs.forEach(function (i) { t.tBodies[0].appendChild(linhas[i]); });
      pagina.appendChild(t);
      if (n === paginas.length - 1) {
        barra.style.cssText += ';position:absolute;left:0;right:0;bottom:0;margin:0;padding:0';
        pagina.appendChild(barra);
      }
      return pagina;
    });
    fragmentos.forEach(function (p) { g.parentNode.insertBefore(p, g); });
    g.parentNode.removeChild(g);
  });
  var todas = Array.prototype.slice.call(document.querySelectorAll('div.pagina'));
  todas.forEach(function (p, n) {
    p.style.breakAfter = n === todas.length - 1 ? 'auto' : 'page';
    if (todas.length > 1) {
      var num = document.createElement('span');
      num.className = 'num-pagina';
      num.textContent = (n + 1) + ' - ' + todas.length;
      num.style.cssText = "position:absolute;right:12mm;bottom:6mm;font-family:'Montserrat',Arial,sans-serif;font-size:11px;font-weight:600;color:#555555";
      p.appendChild(num);
    }
  });
}

window.__distribuirLinhas = distribuirLinhas;
window.__paginarAnexo = paginarAnexo;
if (typeof document !== 'undefined' && document.querySelector) paginarAnexo();
`;
