// Ficheiro: components/ficha/outros/PainelDocumentoGerado.tsx
// Aba Outros da Ficha: um documento gerado na IS (servidor/documentos/is/).
//   corpo: as páginas do PDF no MESMO visor (e tamanho de página) da aba Guias (PaginasPdf); os bytes vêm do
//     repasse do servidor (POST /api/arquivos/baixar — o Storage não libera leitura por script, CORS) e, sem
//     ele, da URL de download;
//   barra inferior: "Imprimir" (abre o PDF numa NOVA guia do navegador, como em Ficha › Exames/Guias) e "Zimbra
//     SEC-JRS" (função ficha.zimbraSecretaria — mesmo EnviarDocumentoSecretariaDialog das abas Exames/Atestados,
//     agora também para `documentoId`).
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CascaPainelFicha, type AcaoBarraFicha } from '../CascaPainelFicha';
import { PaginasPdf } from '../guias/PaginasPdf';
import { EnviarDocumentoSecretariaDialog } from '../exames/EnviarDocumentoSecretariaDialog';
import { abrirPdf } from '../../../services/abrirPdf';
import { baixarDoServidor } from '../../../services/apiClient';
import { caminhoDocumentoIS } from '../../../utils/documentosIS';
import { type RegistroDocumentoIS } from '../../../services/documentosIS';

interface Props {
  doc: RegistroDocumentoIS;
  podeZimbra: boolean;
  onAviso: (msg: string, tom?: 'success' | 'error') => void;
}

export const PainelDocumentoGerado: React.FC<Props> = ({ doc, podeZimbra, onAviso }) => {
  const [dados, setDados] = useState<ArrayBuffer | null>(null);
  const [erro, setErro] = useState('');
  // O id do registro é o mesmo do arquivo (servidor/documentos/is/servico.ts).
  const caminho = doc.isId && doc.tipo ? caminhoDocumentoIS(doc.isId, doc.tipo, doc.id) : '';
  useEffect(() => {
    setDados(null); setErro('');
    let vivo = true;
    const direto = () => (doc.pdfUrl ? fetch(doc.pdfUrl).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }) : Promise.reject(new Error('sem url')));
    (caminho ? baixarDoServidor('/api/arquivos/baixar', { caminho }, { timeoutMs: 60_000 }).catch(direto) : direto())
      .then(b => b.arrayBuffer())
      .then(buf => { if (vivo) setDados(buf); })
      .catch(() => { if (vivo) setErro('Não foi possível baixar o PDF do documento.'); });
    return () => { vivo = false; };
  }, [doc.id, doc.isId, doc.tipo, doc.pdfUrl, caminho]);

  const [enviando, setEnviando] = useState(false);
  // Imprimir: resolve a URL (getDownloadURL) só no clique, como em services/abrirPdf.ts.
  const imprimir = () => abrirPdf(() => (doc.pdfUrl ? Promise.resolve(doc.pdfUrl) : Promise.reject(new Error('sem url')))).catch(() => onAviso('Não foi possível abrir o PDF.', 'error'));

  const acoes: AcaoBarraFicha[] = [];
  if (podeZimbra) acoes.push({ id: 'zimbra', rotulo: 'Zimbra SEC-JRS', icone: 'forward_to_inbox', variante: 'secondary', onClick: () => setEnviando(true) });
  acoes.push({ id: 'imprimir', rotulo: 'Imprimir', icone: 'print', onClick: imprimir });

  return (
    <CascaPainelFicha
      titulo={`${doc.titulo} · IS ${doc.is}`} icone="description"
      // Mesma estrutura do painel das Guias (cabeçalho + visor), para as páginas terem o mesmo tamanho.
      subtitulo={[
        doc.criadoEmMs ? `gerado em ${new Date(doc.criadoEmMs).toLocaleString('pt-BR')}` : '',
        doc.assinanteNome ? `assinado por ${doc.assinanteNome}` : '',
        `e-mail ao inspecionado: ${doc.emailEnviado ? 'enviado' : 'não enviado'}`,
        doc.resumo,
      ].filter(Boolean).join(' · ')}
      acoes={acoes}
    >
      <PaginasPdf dados={dados} erroUrl={erro} rotulo={`Páginas do documento ${doc.titulo} da IS ${doc.is}`} />

      {enviando && createPortal(
        <EnviarDocumentoSecretariaDialog
          isId={doc.isId} numeroIs={typeof doc.is === 'number' ? doc.is : Number(doc.is) || 0} documentoId={doc.id} documento={doc.titulo}
          onClose={() => setEnviando(false)}
          onEnviado={msg => { setEnviando(false); onAviso(msg); }}
        />,
        document.body,
      )}
    </CascaPainelFicha>
  );
};
