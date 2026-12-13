// Ficheiro: scripts/documentos/gerar-guias-exemplo.ts
// Gera um PDF de exemplo das GUIAS DE EXAMES (dados fictícios) para conferência visual dos modelos
// (servidor/documentos/guiasExames/pdf.ts): todas as guias de uma inspecionada de 45 anos em "Serviço com explosivos"
// (laboratoriais, audiometria, odontológico, oftalmologia especial, laudo ginecológico, exames de imagem e outros).
// Uso: CHROMIUM_PATH=/opt/pw-browsers/chromium npx tsx scripts/documentos/gerar-guias-exemplo.ts [saida.pdf] [finalidade] [sexo: M|F] [limite de guias]
// Para ver as páginas: pdftoppm -r 60 -png saida.pdf pagina
import { writeFileSync } from 'node:fs';
import { pdfGuiasExames } from '../../servidor/documentos/guiasExames/pdf';
import { examesDasGuias, paginasDasGuias } from '../../utils/guiasExames';
import { partesDoInspecionado } from '../../utils/inspecionadoGuia';

const saida = process.argv[2] || 'exemplo-guias.pdf';
const finalidade = process.argv[3] || 'Serviço com explosivos';
const feminino = (process.argv[4] || 'F').toUpperCase() === 'F';
const limite = Number(process.argv[5]) || Infinity;
const paginas = paginasDasGuias(examesDasGuias(finalidade, feminino ? 'Feminino' : 'Masculino', 45)).slice(0, limite);
const inspecionado = process.env.NOME_EXEMPLO || '1T (T) 12.3456.78 MARIA DA SILVA EXEMPLO';
const pdf = await pdfGuiasExames({
  numeroIS: 260123,
  inspecionado,
  finalidade,
  paginas,
  ...partesDoInspecionado(inspecionado),
  om: 'HNRe',
  sexo: feminino ? 'Feminino' : 'Masculino',
  dataNascimento: '1981-02-05',
  presidenteNome: 'Mauriston Renan Martins Silva',
  presidentePosto: 'Capitão-Tenente (Md)',
});
writeFileSync(saida, pdf);
console.log(`${saida}: ${paginas.length} guias`);
process.exit(0);
