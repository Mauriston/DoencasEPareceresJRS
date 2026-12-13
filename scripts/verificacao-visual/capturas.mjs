// Ficheiro: scripts/verificacao-visual/capturas.mjs
// Capturas de tela (Playwright/Chromium) contra o app real rodando nos emuladores, já semeado por
// dados.mjs. Cada captura é { id, perfil, rodar(pagina, ctx) }; rodar(...) navega, espera o que
// precisa e tira uma ou mais screenshot(s) com ctx.foto(nome, alvo?) — alvo opcional (um Locator)
// recorta a captura nele; sem alvo, a tela inteira.
//
// Para verificar outra página do app: adicione um novo objeto a CAPTURAS (ou um novo arquivo que
// exporte capturas e seja importado aqui) — ver README.md desta pasta.
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
import {
  SENHA, ADMIN, MEDICO_JRS_1, MEDICO_JRS_2, MEDICO_MPI, SECRETARIA, FINALIDADE_LONGA, CONCURSO, INSPECIONADOS,
} from './dados.mjs';

const PASTA = new URL('./screenshots/', import.meta.url).pathname;

const entrar = async (pagina, usuario) => {
  await pagina.getByLabel('Toque para continuar').click({ timeout: 5_000 }).catch(() => { /* sem splash */ });
  await pagina.getByLabel('NIP').fill(usuario.nip);
  await pagina.getByLabel('Senha').fill(SENHA);
  await pagina.getByRole('button', { name: /entrar/i }).click();
  await pagina.getByRole('heading', { level: 1, name: /Bom dia|Boa tarde|Boa noite|^Início$/ }).first().waitFor({ timeout: 15_000 });
  await pagina.getByRole('button', { name: 'Entendi' }).click({ timeout: 4_000 }).catch(() => { /* sem aviso para este perfil */ });
};

/** Dentro de um `rodar`: tira a foto (tela inteira, ou recortada em `alvo`) com um nome só seu. */
const criarCtx = (pagina, idCaptura, url) => {
  let n = 0;
  return {
    url,
    foto: async (sufixo, alvo) => {
      n += 1;
      const nome = `${String(n).padStart(2, '0')}-${idCaptura}${sufixo ? `--${sufixo}` : ''}.png`;
      const caminho = `${PASTA}${nome}`;
      if (alvo) await alvo.screenshot({ path: caminho });
      else await pagina.screenshot({ path: caminho, fullPage: false });
      console.log(`  · ${nome}`);
      return caminho;
    },
  };
};

// A IS 50004 (aberta, finalidade bem longa) e a 50002 (agendada hoje, perito com foto) aparecem no
// grupo "Hoje"/"Abertas · sem agendamento" da aba Ativas; a 50101 (finalizada) tem a OM no Inspecionado.
/** Rola até a n-ésima figura do texto e espera a imagem (loading="lazy") terminar de carregar. */
const verFigura = async (pagina, n) => {
  const img = pagina.locator('.md-figura img').nth(n);
  await img.scrollIntoViewIfNeeded();
  await img.evaluate(el => (el.complete && el.naturalWidth > 0
    ? Promise.resolve()
    : new Promise(r => { el.addEventListener('load', r, { once: true }); el.addEventListener('error', r, { once: true }); })));
  await pagina.waitForTimeout(300); // o layout acomoda depois que a imagem ganha altura
};

const linhaDaIS = (pagina, numero) => pagina.locator('tr', { has: pagina.getByRole('button', { name: `Abrir IS ${numero}` }) });

const CAPTURAS = [
  // --- Inspeções de Saúde (auditoria v3.3): ordem das colunas, filtro de Finalidade, hover do avatar,
  //     alternância Tabela/Calendário com texto e a visão padrão abrindo em Calendário. --------------
  {
    id: 'inspecoes-visao-padrao-calendario',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      // Contexto novo = navegador novo (sem preferência salva): o padrão passa a ser Calendário.
      await pagina.goto(`${ctx.url}#/inspecoes`);
      await pagina.getByRole('heading', { name: 'Inspeções de Saúde' }).waitFor();
      await pagina.getByRole('radio', { name: 'Calendário', checked: true }).waitFor();
      await ctx.foto('');
    },
  },
  {
    id: 'inspecoes-tabela-ordem-colunas',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?visao=tabela`);
      await pagina.getByRole('columnheader', { name: 'Finalidade' }).waitFor();
      await ctx.foto('');
      // Cabeçalho da tabela, de perto (Quando · IS · Inspecionado · Finalidade · Status · Perito · ⋮).
      await ctx.foto('cabecalho', pagina.locator('table.md\\:table thead'));
    },
  },
  {
    id: 'inspecoes-coluna-inspecionado-nome-om',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?visao=tabela`);
      const om = INSPECIONADOS.find((m) => m.nip === '40000002').om; // IS 50002
      const linha = linhaDaIS(pagina, 50002);
      await linha.getByText(new RegExp(`\\(${om}\\)`)).waitFor();
      await ctx.foto('', linha);
    },
  },
  {
    id: 'inspecoes-coluna-finalidade-quebra-linha',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?visao=tabela`);
      const linha = linhaDaIS(pagina, 50004);
      await linha.getByText(FINALIDADE_LONGA.slice(0, 30)).waitFor();
      await ctx.foto('', linha);
    },
  },
  {
    id: 'inspecoes-avatar-perito-hover',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?visao=tabela`);
      const linha = linhaDaIS(pagina, 50002); // perito com foto (MEDICO_JRS_1)
      await linha.waitFor();
      // Tela cheia: o avatar cresce via transform e pode extrapolar a caixa da linha.
      await ctx.foto('antes');
      await linha.getByLabel(new RegExp(`Perito ${MEDICO_JRS_1.usuario}`)).hover();
      await pagina.waitForTimeout(400); // a mola (spring) do hover assenta
      await ctx.foto('hover');
    },
  },
  {
    id: 'inspecoes-menu-contexto-copiar',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?situacao=finalizadas&visao=tabela`);
      const linha = linhaDaIS(pagina, 50101); // finalizada, já com TIS registrado
      await linha.waitFor();
      await linha.click({ button: 'right' });
      const menu = pagina.getByRole('menu', { name: 'Copiar' });
      await menu.waitFor();
      await ctx.foto('', menu);
    },
  },
  {
    id: 'inspecoes-filtro-finalidade-ativas',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?visao=tabela`);
      await pagina.getByRole('button', { name: /^Finalidade:/ }).click();
      await pagina.getByRole('dialog', { name: 'Finalidade' }).waitFor();
      await ctx.foto('');
    },
  },
  {
    id: 'inspecoes-filtro-finalidade-finalizadas',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?situacao=finalizadas&visao=tabela`);
      await pagina.getByRole('tab', { name: /^Finalizadas/, selected: true }).waitFor();
      await pagina.getByRole('button', { name: /^Finalidade:/ }).click();
      await pagina.getByRole('dialog', { name: 'Finalidade' }).waitFor();
      await ctx.foto('');
    },
  },
  {
    id: 'inspecoes-alternancia-visao-textos',
    perfil: MEDICO_JRS_1,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/inspecoes?visao=tabela`);
      const alternancia = pagina.getByRole('radiogroup', { name: 'Forma de visualização' });
      await alternancia.waitFor();
      await ctx.foto('tabela', alternancia);
      await pagina.getByRole('radio', { name: 'Calendário' }).click();
      await pagina.getByRole('radio', { name: 'Calendário', checked: true }).waitFor();
      await ctx.foto('calendario', alternancia);
    },
  },

  // --- Varredura das demais páginas (Admin: acesso a tudo), para conferir conteúdo real em vez de
  //     tela vazia. Adicione aqui outra página sempre que quiser incluí-la nesta verificação. -------
  { id: 'home', perfil: ADMIN, rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/`); await ctx.foto(''); } },
  {
    id: 'painel', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/painel`); await pagina.getByRole('heading', { name: 'Painel' }).waitFor(); await ctx.foto(''); },
  },
  {
    id: 'militares-inspecionados', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/inspecionados`); await pagina.getByRole('heading', { name: 'Inspecionados' }).waitFor(); await ctx.foto(''); },
  },
  {
    id: 'pareceres', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/pareceres`); await pagina.getByRole('heading', { name: 'Pareceres' }).waitFor(); await ctx.foto(''); },
  },
  {
    id: 'pericia-menor', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/pericia-menor/historico`); await pagina.getByRole('heading', { name: 'Perícia Menor' }).waitFor(); await ctx.foto(''); },
  },
  {
    id: 'concursos', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/concursos/${CONCURSO.id}`); await pagina.getByText('CANDIDATO DE HOJE').first().waitFor(); await ctx.foto(''); },
  },
  {
    id: 'escala-spa', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/escala`); await pagina.getByRole('heading', { name: 'Escala de Serviço' }).waitFor(); await ctx.foto(''); },
  },
  {
    id: 'protocolos-clinicos', perfil: ADMIN,
    rodar: async (pagina, ctx) => {
      // Ao abrir: a capa (páginas 1 a 4 do PDF) e o índice fechado, só com as seções.
      await pagina.goto(`${ctx.url}#/normas/protocolos-clinicos`);
      await pagina.getByRole('heading', { name: 'Protocolos Clínicos' }).waitFor();
      await pagina.locator('img[alt^="Capa:"]').waitFor();
      await ctx.foto('');
      // Accordion: clicar numa seção abre os protocolos dela.
      await pagina.getByRole('button', { name: /I · Cardiologia/ }).click();
      await pagina.getByRole('button', { name: 'Dor torácica' }).waitFor();
      await pagina.waitForTimeout(400); // o chevron da seção gira (transition-transform)
      await ctx.foto('indice-aberto', pagina.locator('nav[aria-label="Índice dos Protocolos Clínicos"]'));
      // Protocolo com tabelas e protocolo com fluxograma/radiografia, pelo índice.
      await pagina.goto(`${ctx.url}#/normas/protocolos-clinicos?p=dor-toracica`);
      await pagina.getByRole('heading', { name: 'DOR TORÁCICA', level: 1 }).waitFor();
      await ctx.foto('tabelas', pagina.locator('.md-protocolos .md-tabela').first());
      await pagina.goto(`${ctx.url}#/normas/protocolos-clinicos?p=avaliacao-da-radiografia-ortopedica-na-emergencia`);
      await pagina.locator('.md-figura img').first().waitFor();
      await ctx.foto('imagens', pagina.locator('.md-figura').first());
      // Fluxograma com legenda, no fim do protocolo da crise hipertensiva.
      await pagina.goto(`${ctx.url}#/normas/protocolos-clinicos?p=crise-hipertensiva`);
      await pagina.locator('.md-figura img').nth(3).waitFor();
      await ctx.foto('fluxograma', pagina.locator('.md-figura').nth(3));
      // Celular: barra fixa com o protocolo atual e o índice em drawer.
      await pagina.setViewportSize({ width: 390, height: 844 });
      await ctx.foto('celular');
      await pagina.getByRole('button', { name: /Cardiologia · Crise hipertensiva/ }).click();
      await pagina.getByRole('dialog', { name: 'Índice' }).waitFor();
      await ctx.foto('celular-indice');
      // Autores um por linha no começo do protocolo.
      await pagina.setViewportSize({ width: 1440, height: 960 });
      await pagina.goto(`${ctx.url}#/normas/protocolos-clinicos?p=manejo-da-dor-aguda-na-emergencia`);
      await pagina.getByRole('heading', { name: 'MANEJO DA DOR AGUDA NA EMERGÊNCIA', level: 1 }).waitFor();
      await ctx.foto('autores', pagina.locator('.md-protocolos p').first());
    },
  },
  // --- Menu lateral (desktop): fixo aberto, trilho e a abertura ao passar o mouse. ---------------
  {
    id: 'menu-lateral', perfil: ADMIN,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/`);
      const recolher = pagina.getByRole('button', { name: 'Recolher menu' });
      await recolher.waitFor();
      await ctx.foto('aberto');
      // 1º clique: recolhe para o trilho de ícones.
      await recolher.click();
      const manter = pagina.getByRole('button', { name: 'Manter o menu aberto' });
      await manter.waitFor();
      await pagina.mouse.move(700, 500); // tira o ponteiro de cima do menu
      await pagina.waitForTimeout(400);
      await ctx.foto('trilho');
      // Passar o mouse sobre o trilho abre o menu por cima do conteúdo (a página não se mexe).
      await pagina.getByRole('navigation').first().hover();
      await pagina.getByRole('link', { name: 'Protocolos Clínicos' }).first().waitFor();
      await pagina.waitForTimeout(400);
      await ctx.foto('trilho-hover');
      // 2º clique: volta a ficar aberto de forma fixa.
      await manter.click();
      await pagina.mouse.move(700, 500);
      await pagina.waitForTimeout(400);
      await ctx.foto('fixo-de-novo');
      // Fim da lista: Formação (Vídeos e Apresentações, com ícones distintos) e Sistema.
      const menu = pagina.getByRole('navigation').first();
      await menu.evaluate(el => el.scrollTo(0, el.scrollHeight));
      await pagina.waitForTimeout(300);
      await ctx.foto('fim-da-lista', menu);
    },
  },
  // --- Busca global: os protocolos entram no índice, respeitando a permissão da página. -----------
  {
    id: 'busca-protocolos', perfil: ADMIN,
    rodar: async (pagina, ctx) => {
      await pagina.goto(`${ctx.url}#/`);
      await pagina.getByLabel('Buscar páginas e doenças').fill('cardiologia');
      await pagina.getByRole('listbox').waitFor();
      await ctx.foto('secao');
      await pagina.getByLabel('Buscar páginas e doenças').fill('crise falcêmica');
      await pagina.getByRole('option', { name: /Crise falcêmica/ }).first().waitFor();
      await ctx.foto('protocolo');
    },
  },
  {
    id: 'ordem-interna-pop', perfil: ADMIN,
    rodar: async (pagina, ctx) => {
      // Índice em cards (um por documento).
      await pagina.goto(`${ctx.url}#/normas/ordem-interna`);
      await pagina.getByRole('heading', { name: 'Ordem Interna e POP' }).waitFor();
      await ctx.foto('');
      // Ordem Interna: texto + índice lateral com as seções do documento aberto.
      await pagina.getByRole('button', { name: /Ordem Interna JRS\/HNRe/ }).click();
      await pagina.getByRole('heading', { name: 'ORDEM INTERNA Nº 02-05D', level: 1 }).waitFor();
      await ctx.foto('ordem-interna');
      // Referências e Anexos em alíneas por letra; os Anexos levam à própria seção e
      // as referências B e D levam à DGPM-406 e à Resolução CFM na Legislação.
      await ctx.foto('referencias-anexos', pagina.locator('.md-alineas').first().locator('xpath=..'));
      // Clicar no Anexo C rola até a seção do Anexo C.
      await pagina.locator('.md-ordem-interna').getByRole('button', { name: 'Fluxograma de Inspeções de Saúde do MPIQ' }).click();
      // O clique espera as figuras carregarem (altura final) e a rolagem é suave: dar tempo às duas.
      await pagina.waitForTimeout(3000);
      await ctx.foto('ancora-anexo-c');
      // Fluxograma do Anexo A (imagem extraída do PDF assinado, em public/ordem-interna/).
      await verFigura(pagina, 0);
      await ctx.foto('anexo-fluxograma', pagina.locator('.md-figura').first());
      // Tocar na imagem abre o modal só com a imagem; o botão de lupa mostra em tamanho real.
      await pagina.locator('.md-figura-zoom').first().click();
      await pagina.getByRole('dialog', { name: /Imagem ampliada/ }).waitFor();
      await pagina.waitForTimeout(400);
      await ctx.foto('imagem-ampliada');
      await pagina.getByRole('button', { name: 'Ver a imagem em tamanho real' }).click();
      await pagina.waitForTimeout(400);
      await ctx.foto('imagem-tamanho-real');
      await pagina.getByRole('button', { name: 'Fechar a imagem' }).click();
      // Índice em acordeão: recolher a Ordem Interna e expandir o POP 2/2026 sem sair do documento.
      await pagina.getByRole('button', { name: /Expandir as seções de POP 2\/2026/ }).click();
      await pagina.waitForTimeout(300);
      await ctx.foto('indice-acordeao', pagina.locator('aside:has([id^="oi-aside-painel-"])'));
      // POP 1/2026: capturas da planilha no corpo do documento.
      await pagina.goto(`${ctx.url}#/normas/ordem-interna?doc=pop-1-2026`);
      await pagina.getByRole('heading', { name: 'POP JRS/HNRe nº 1/2026', level: 1 }).waitFor();
      await verFigura(pagina, 0);
      await ctx.foto('pop-1', pagina.locator('.md-figura').first());
      // Celular: barra fixa com o documento atual e o índice em drawer.
      await pagina.setViewportSize({ width: 390, height: 844 });
      await pagina.goto(`${ctx.url}#/normas/ordem-interna`);
      await pagina.getByRole('heading', { name: 'Ordem Interna e POP' }).waitFor();
      await ctx.foto('celular-indice-cards');
      await pagina.goto(`${ctx.url}#/normas/ordem-interna?doc=pop-3-2026`);
      await pagina.getByRole('heading', { name: 'POP JRS/HNRe nº 3/2026', level: 1 }).waitFor();
      await ctx.foto('celular');
      await pagina.locator('.sticky').getByRole('button', { name: /POP 3\/2026/ }).click();
      await pagina.getByRole('dialog', { name: 'Índice' }).waitFor();
      await pagina.waitForTimeout(600); // o bottom sheet termina de subir
      await ctx.foto('celular-indice');
      await pagina.setViewportSize({ width: 1440, height: 960 });
    },
  },
  {
    id: 'ferias', perfil: ADMIN,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/ferias`); await pagina.getByRole('heading', { name: 'Férias' }).waitFor(); await ctx.foto(''); },
  },
  // Secretaria e MPI: só para variar o perfil logado numa página comum (Início), confirmando o login.
  {
    id: 'home-secretaria', perfil: SECRETARIA,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/`); await ctx.foto(''); },
  },
  {
    id: 'home-medico-mpi', perfil: MEDICO_MPI,
    rodar: async (pagina, ctx) => { await pagina.goto(`${ctx.url}#/`); await ctx.foto(''); },
  },
];

/** Tira todas as capturas (ou só as que o id contém `filtro`) e devolve os caminhos gravados. */
export const capturar = async (url, filtro = '') => {
  rmSync(PASTA, { recursive: true, force: true });
  mkdirSync(PASTA, { recursive: true });
  const lista = filtro ? CAPTURAS.filter((c) => c.id.includes(filtro)) : CAPTURAS;
  if (!lista.length) throw new Error(`Nenhuma captura com "${filtro}" no id.`);

  const navegador = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
  try {
    for (const captura of lista) {
      console.log(`→ ${captura.id} (${captura.perfil.usuario})`);
      const contexto = await navegador.newContext({ viewport: { width: 1440, height: 960 }, locale: 'pt-BR' });
      const pagina = await contexto.newPage();
      pagina.setDefaultTimeout(20_000);
      await pagina.goto(url);
      await entrar(pagina, captura.perfil);
      await captura.rodar(pagina, criarCtx(pagina, captura.id, url));
      await contexto.close();
    }
  } finally {
    await navegador.close();
  }
  return PASTA;
};
