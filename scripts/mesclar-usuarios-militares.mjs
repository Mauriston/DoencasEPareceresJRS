// Mescla dados entre "usuarios" (quem acessa o app) e "militares" (cadastro de inspecionados): todo usuário
// também é um inspecionado (ligados pelo NIP — militares.id = NIP só dígitos), mas cada cadastro foi
// preenchido em momentos diferentes e tem campos que faltam no outro.
//
// Política: só PREENCHE o que está vazio num lado e tem valor no outro; nunca sobrescreve um valor já
// gravado. Quando os dois lados têm valores DIFERENTES e não vazios, só avisa (CONFLITO) — não decide sozinho.
// Campos de e-mail (email/gmail/emailPessoal) ficam de fora da mesclagem automática: o significado de cada um
// (institucional, Google, pessoal) pode não ser o mesmo nos dois cadastros; resolva manualmente se houver conflito.
//
// Campos mesclados: celular, dataNascimento, crm(Pe)/rqe/especialidade, fotoUrl/imageProfile.
//
// Uso (credenciais padrão do Google, ex.: GOOGLE_APPLICATION_CREDENTIALS):
//   node scripts/mesclar-usuarios-militares.mjs            # simulação (não grava nada)
//   node scripts/mesclar-usuarios-militares.mjs --aplicar  # grava
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const aplicar = process.argv.includes('--aplicar');

const db = getFirestore(initializeApp({ credential: applicationDefault(), projectId: 'jrs-app-web' }));

const usuarios = (await db.collection('usuarios').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const militares = (await db.collection('militares').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const militarPorId = new Map(militares.map(m => [m.id, m]));

// Pares de campo: [campo em usuarios, campo em militares].
const PARES = [
  ['celular', 'celular'],
  ['dataNascimento', 'dataNascimento'],
  ['crmPe', 'crm'],
  ['rqe', 'rqe'],
  ['especialidade', 'especialidade'],
  ['imageProfile', 'fotoUrl'],
];

let semMilitar = 0;
let patchesUsuarios = 0;
let patchesMilitares = 0;
let conflitos = 0;

for (const u of usuarios) {
  const nip = (u.nip || '').replace(/\D/g, '');
  const m = nip ? militarPorId.get(nip) : undefined;
  if (!m) { console.log(`SEM MILITAR   usuarios/${u.id}  ${u.usuario}  NIP=${nip || '—'} (não achado em "militares")`); semMilitar++; continue; }

  const patchUsuario = {};
  const patchMilitar = {};
  for (const [campoU, campoM] of PARES) {
    const vu = String(u[campoU] ?? '').trim();
    const vm = String(m[campoM] ?? '').trim();
    if (vu && vm && vu !== vm) { console.log(`CONFLITO      ${u.usuario}  ${campoU}="${vu}" × militares.${campoM}="${vm}" (não mexido)`); conflitos++; continue; }
    if (!vu && vm) patchUsuario[campoU] = m[campoM];
    if (!vm && vu) patchMilitar[campoM] = u[campoU];
  }

  if (Object.keys(patchUsuario).length) {
    console.log(`${aplicar ? 'OK' : '(simulação)'}  usuarios/${u.id} (${u.usuario}) ← ${JSON.stringify(patchUsuario)}`);
    patchesUsuarios++;
    if (aplicar) await db.collection('usuarios').doc(u.id).update(patchUsuario);
  }
  if (Object.keys(patchMilitar).length) {
    console.log(`${aplicar ? 'OK' : '(simulação)'}  militares/${m.id} (${m.nome}) ← ${JSON.stringify(patchMilitar)}`);
    patchesMilitares++;
    if (aplicar) await db.collection('militares').doc(m.id).update(patchMilitar);
  }
}

console.log(`\n${usuarios.length} usuários · ${semMilitar} sem cadastro em "militares" (confira o NIP) · `
  + `${patchesUsuarios} usuarios atualizados · ${patchesMilitares} militares atualizados · ${conflitos} conflitos`);
if (!aplicar) console.log('Simulação: rode com --aplicar para gravar.');
