// Ficheiro: components/ficha/inspecoes/documentos/FormTermoCursoFormacao.tsx
// Formulário do "Termo de Cientificação de Recurso" (IS para conclusão de Curso de Formação): sem campos (data do laudo
// e nº da IS vêm da IS; assina sempre o Presidente com rubrica). Gerador: servidor/documentos/is/termoCursoFormacao.ts.
import React from 'react';
import { DialogFormularioDocumento } from './DialogFormularioDocumento';
import type { PropsFormularioDocumentoIS } from './tipos';

const dataBr = (iso: string | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

export const FormTermoCursoFormacao: React.FC<PropsFormularioDocumentoIS> = ({ is, enviando, onEnviar, onCancelar }) => {
  const dataLaudo = dataBr(is.dataLaudo);
  return (
    <DialogFormularioDocumento titulo="Termo de Cientificação de Recurso" icone="gavel" enviando={enviando} onCancelar={onCancelar} onGerar={() => onEnviar({})}>
      <p className="text-sm text-ink-3">Gerar o Termo de Cientificação de Recurso da IS nº <b>{is.is}</b> ({is.finalidade}).</p>
      <p className="text-sm text-ink-3">
        Laudo exarado em: <b>{dataLaudo || 'sem data de laudo na IS'}</b>. Assinado pelo Presidente da JRS, com rubrica. A observação do requerimento
        (item 17.13.3 &ldquo;b&rdquo; da DGPM-406) segue o texto cadastrado em Administração › Templates de documentos.
      </p>
    </DialogFormularioDocumento>
  );
};
