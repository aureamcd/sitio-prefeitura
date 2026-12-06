'use client';

import { useState, useMemo, useCallback, useEffect, Fragment } from 'react';
import ContentPage from '@/components/layout/ContentPage';
import FilterPanel, { FilterValues } from '@/components/ui/FilterPanel';
import DataTable from '@/components/ui/DataTable';
import Pagination from '@/components/ui/Pagination';
import { createBrowserClient, useAvailableYears } from '@/lib/supabase/client';
import { useTodayDate } from '@/lib/hooks/useTodayDate';
import { usePagination } from '@/lib/hooks/usePagination';
import {
  Landmark,
  TrendingUp,
  AlertCircle,
  Building,
  Info,
  FileText,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Banknote,
  ClipboardCheck,
  UserCheck,
  FolderOpen,
} from 'lucide-react';

const PAGE_SIZE = 20;

function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

interface DocLink {
  title: string;
  url: string;
}

interface ExecucaoData {
  valor_recebido?: number | null;
  valor_empenhado?: number | null;
  valor_liquidado?: number | null;
  valor_pago?: number | null;
  numero_empenho?: string | null;
  data_empenho?: string | null;
  ordem_bancaria?: string | null;
  data_pagamento?: string | null;
  situacao?: string | null;
}

interface ContaEspecifica {
  banco?: string | null;
  agencia?: string | null;
  conta?: string | null;
  observacao?: string | null;
}

interface PlanoTrabalho {
  status?: string | null;
  url?: string | null;
  documentos?: DocLink[];
}

interface EmendaRawJson {
  esfera?: string;
  parlamentar_proponente?: string | null;
  partido?: string | null;
  codigo_identificador?: string | null;
  modalidade?: string | null;
  funcao?: string | null;
  plano_trabalho?: PlanoTrabalho | null;
  orgao_executor?: string | null;
  conta_especifica?: ContaEspecifica | null;
  credor?: string | null;
  execucao?: ExecucaoData | null;
  instrumentos_vinculados?: string | null;
  outros_documentos?: DocLink[];
  anexos?: DocLink[];
  [key: string]: unknown;
}

interface CadastroEmendaRow {
  id: string;
  ano: number;
  empresa: string | null;
  numero_emenda: string | null;
  parlamentar: string | null;
  objeto: string | null;
  beneficiario: string | null;
  valor_previsto: number | null;
  pdf_url: string | null;
  raw_json?: EmendaRawJson | null;
}

function getEmendaFields(row: CadastroEmendaRow) {
  const rj = row.raw_json || {};
  const plano = rj.plano_trabalho || null;
  const conta = rj.conta_especifica || null;
  const exec = rj.execucao || null;

  const outrosDocs: DocLink[] = Array.isArray(rj.outros_documentos) && rj.outros_documentos.length > 0
    ? rj.outros_documentos
    : row.pdf_url
    ? [{ title: 'Documento Principal', url: row.pdf_url }]
    : [];

  const planoDocs: DocLink[] = Array.isArray(plano?.documentos) && plano.documentos.length > 0
    ? plano.documentos
    : plano?.url
    ? [{ title: 'Plano de Trabalho', url: plano.url }]
    : [];

  return {
    parlamentar: rj.parlamentar_proponente !== undefined ? rj.parlamentar_proponente : row.parlamentar,
    parlamentarDisplay: rj.parlamentar_proponente || row.parlamentar || null,
    partido: rj.partido || null,
    codigoIdentificador: rj.codigo_identificador || row.numero_emenda || null,
    ano: row.ano,
    modalidade: rj.modalidade || null,
    objeto: row.objeto || null,
    funcao: rj.funcao || null,
    planoStatus: plano?.status || null,
    planoDocs,
    orgaoExecutor: rj.orgao_executor || row.beneficiario || null,
    conta,
    credor: rj.credor || null,
    valorEmenda: row.valor_previsto,
    exec,
    instrumentos: rj.instrumentos_vinculados || null,
    outrosDocs,
  };
}

function generateEmendasCSV(rows: CadastroEmendaRow[]) {
  const headers = [
    '3.1 Parlamentar(es) Proponente(s)',
    '3.2 Partido',
    '3.3 Código Identificador',
    '3.4 Ano',
    '3.5 Modalidade',
    '3.6 Objeto da Despesa',
    '3.7 Função',
    '3.8 Plano de Trabalho',
    '3.9 Órgão Executor',
    '3.10 Banco / Agência / Conta Específica',
    '3.11 Credor',
    '3.12 Valor da Emenda (R$)',
    '3.13 Execução - Recebido (R$)',
    '3.13 Execução - Empenhado (R$)',
    '3.13 Execução - Liquidado (R$)',
    '3.13 Execução - Pago (R$)',
    '3.13 Execução - Empenho / Situação',
    '3.14 Instrumentos Vinculados',
    '3.15 Documentos Relacionados',
  ];

  const csvRows = rows.map((row) => {
    const f = getEmendaFields(row);
    const contaStr = f.conta
      ? [f.conta.banco, f.conta.agencia ? `Ag. ${f.conta.agencia}` : null, f.conta.conta ? `Cc. ${f.conta.conta}` : null]
          .filter(Boolean)
          .join(' | ')
      : '';
    const planoStr = [f.planoStatus, ...f.planoDocs.map((d) => d.url)].filter(Boolean).join(' | ');
    const execSituacao = [f.exec?.numero_empenho, f.exec?.ordem_bancaria, f.exec?.situacao].filter(Boolean).join(' | ');
    const docsStr = f.outrosDocs.map((d) => `${d.title}: ${d.url}`).join(' | ');

    return [
      f.parlamentar || '',
      f.partido || '',
      f.codigoIdentificador || '',
      String(f.ano || ''),
      f.modalidade || '',
      f.objeto || '',
      f.funcao || '',
      planoStr,
      f.orgaoExecutor || '',
      contaStr,
      f.credor || '',
      f.valorEmenda != null ? String(f.valorEmenda) : '',
      f.exec?.valor_recebido != null ? String(f.exec.valor_recebido) : '',
      f.exec?.valor_empenhado != null ? String(f.exec.valor_empenhado) : '',
      f.exec?.valor_liquidado != null ? String(f.exec.valor_liquidado) : '',
      f.exec?.valor_pago != null ? String(f.exec.valor_pago) : '',
      execSituacao,
      f.instrumentos || '',
      docsStr,
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(';');
  });

  const csv = `\uFEFF${headers.join(';')}\n${csvRows.join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'emendas-parlamentares.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

function FieldCell({ num, label, value }: { num: string; label: string; value: React.ReactNode }) {
  return (
    <div className="bg-gray-50/70 rounded-lg border border-gray-100 px-3 py-2.5">
      <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
        <span className="text-blue-700 mr-1">{num}</span>
        {label}
      </p>
      <div className="text-sm text-gray-800 font-medium mt-0.5 break-words">{value || '—'}</div>
    </div>
  );
}

function EmendasExpandableTable({
  data,
  title,
  loading,
  paginationResetKey,
  showOrigemBadge = false,
}: {
  data: CadastroEmendaRow[];
  title: string;
  loading: boolean;
  paginationResetKey: string;
  showOrigemBadge?: boolean;
}) {
  const { slice, page, setPage, totalPages, total, startIndex, endIndex } = usePagination(
    data,
    PAGE_SIZE,
    paginationResetKey
  );
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  if (loading) {
    return (
      <div className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm p-12 flex justify-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-gray-800">{title}</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {data.length} registro{data.length !== 1 ? 's' : ''} · Clique em uma linha para visualizar todos os 15 itens obrigatórios (3.1 a 3.15).
          </p>
        </div>
        {data.length > 0 && (
          <button
            onClick={() => generateEmendasCSV(data)}
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            CSV Completo
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-100 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
              <th className="w-10 px-3 py-3.5 text-center" />
              <th className="px-3 py-3.5 text-left">Código / Ano</th>
              <th className="px-3 py-3.5 text-left">Parlamentar / Partido</th>
              <th className="px-3 py-3.5 text-left">Modalidade / Função</th>
              <th className="px-3 py-3.5 text-left">Objeto da Despesa</th>
              <th className="px-3 py-3.5 text-right">Valor da Emenda</th>
              <th className="px-3 py-3.5 text-right">Execução (Receb. / Pago)</th>
              <th className="px-3 py-3.5 text-center">Documentos</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {slice.map((row) => {
              const isOpen = expanded.has(row.id);
              const f = getEmendaFields(row);
              const allDocs = [
                ...f.planoDocs,
                ...f.outrosDocs.filter((d) => !f.planoDocs.some((p) => p.url === d.url)),
              ];

              return (
                <Fragment key={row.id}>
                  <tr
                    onClick={() => toggleExpand(row.id)}
                    className={`transition-colors cursor-pointer ${isOpen ? 'bg-blue-50/40' : 'hover:bg-gray-50/80'}`}
                  >
                    <td className="px-3 py-4 text-center text-gray-400">
                      <div className="w-6 h-6 rounded-md bg-gray-100 flex items-center justify-center mx-auto text-gray-600">
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </div>
                    </td>

                    <td className="px-3 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-xs font-bold text-gray-900">
                          {row.numero_emenda || '—'}
                        </span>
                        <span className="text-[11px] text-gray-500">Ano: {f.ano}</span>
                        {showOrigemBadge && (
                          <span className="inline-flex w-fit px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                            Estadual/Municipal
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-4 min-w-[180px] max-w-[240px]">
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-900 text-xs leading-snug">
                          {f.parlamentar || '—'}
                        </span>
                        {!f.parlamentar && row.parlamentar && (
                          <span className="text-[11px] text-gray-500">{row.parlamentar}</span>
                        )}
                        <span className="text-[11px] text-gray-500 mt-0.5">
                          Partido: {f.partido || '—'}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-4 min-w-[160px] max-w-[220px]">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium text-gray-800">{f.modalidade || '—'}</span>
                        <span className="text-[11px] text-gray-500">Função: {f.funcao || '—'}</span>
                      </div>
                    </td>

                    <td className="px-3 py-4 min-w-[220px] max-w-[320px]">
                      <span className="text-xs text-gray-700 line-clamp-3 leading-relaxed" title={f.objeto || ''}>
                        {f.objeto || '—'}
                      </span>
                    </td>

                    <td className="px-3 py-4 text-right whitespace-nowrap">
                      <span className="text-sm font-bold text-gray-900 tabular-nums">
                        {formatBRL(f.valorEmenda)}
                      </span>
                    </td>

                    <td className="px-3 py-4 text-right whitespace-nowrap">
                      {f.exec ? (
                        <div className="flex flex-col items-end text-xs tabular-nums">
                          <span className="text-emerald-700 font-semibold">
                            Rec.: {formatBRL(f.exec.valor_recebido)}
                          </span>
                          <span className="text-gray-500">
                            Pago: {formatBRL(f.exec.valor_pago)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>

                    <td
                      className="px-3 py-4 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {allDocs.length > 0 ? (
                        <div className="flex flex-col items-center gap-1">
                          <a
                            href={allDocs[0].url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors"
                          >
                            <FileText size={13} />
                            Ver PDF{allDocs.length > 1 ? ` (+${allDocs.length - 1})` : ''}
                          </a>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="bg-slate-50/90 border-b-2 border-blue-100">
                      <td colSpan={8} className="px-6 py-6">
                        <div className="space-y-4">
                          {/* Bloco 1: Identificação (3.1 a 3.7, 3.9, 3.12) */}
                          <div className="bg-white rounded-xl border border-gray-200/80 p-4 shadow-sm">
                            <div className="flex items-center gap-2 border-b border-gray-100 pb-2 mb-3 text-blue-700 font-semibold text-xs uppercase tracking-wider">
                              <UserCheck size={15} />
                              <span>Identificação e Classificação da Emenda</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <FieldCell num="3.1" label="Parlamentar(es) Proponente(s)" value={f.parlamentar} />
                              <FieldCell num="3.2" label="Partido do(s) Parlamentar(es)" value={f.partido} />
                              <FieldCell num="3.3" label="Código Identificador da Emenda" value={f.codigoIdentificador} />
                              <FieldCell num="3.4" label="Ano da Emenda" value={String(f.ano)} />
                              <FieldCell num="3.5" label="Modalidade da Emenda" value={f.modalidade} />
                              <FieldCell num="3.7" label="Função" value={f.funcao} />
                              <FieldCell num="3.9" label="Órgão Executor" value={f.orgaoExecutor} />
                              <FieldCell num="3.11" label="Credor" value={f.credor} />
                              <FieldCell num="3.12" label="Valor da Emenda" value={formatBRL(f.valorEmenda)} />
                            </div>
                            <div className="mt-3">
                              <FieldCell num="3.6" label="Objeto da Despesa" value={f.objeto} />
                            </div>
                          </div>

                          {/* Bloco 2: Conta Específica (3.10) e Execução (3.13) */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-white rounded-xl border border-gray-200/80 p-4 shadow-sm">
                              <div className="flex items-center gap-2 border-b border-gray-100 pb-2 mb-3 text-emerald-700 font-semibold text-xs uppercase tracking-wider">
                                <Banknote size={15} />
                                <span>3.10 Banco, Agência e Conta Específica</span>
                              </div>
                              {f.conta && (f.conta.banco || f.conta.agencia || f.conta.conta) ? (
                                <div className="grid grid-cols-3 gap-2 text-sm">
                                  <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase">Banco</p>
                                    <p className="font-semibold text-gray-800 mt-0.5">{f.conta.banco || '—'}</p>
                                  </div>
                                  <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase">Agência</p>
                                    <p className="font-mono font-semibold text-gray-800 mt-0.5">{f.conta.agencia || '—'}</p>
                                  </div>
                                  <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase">Conta</p>
                                    <p className="font-mono font-semibold text-gray-800 mt-0.5">{f.conta.conta || '—'}</p>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-sm text-gray-400">—</p>
                              )}
                            </div>

                            <div className="bg-white rounded-xl border border-gray-200/80 p-4 shadow-sm">
                              <div className="flex items-center gap-2 border-b border-gray-100 pb-2 mb-3 text-purple-700 font-semibold text-xs uppercase tracking-wider">
                                <TrendingUp size={15} />
                                <span>3.13 Dados Resumidos da Execução</span>
                              </div>
                              {f.exec ? (
                                <div className="space-y-2">
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                    <div className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                                      <p className="text-[10px] font-bold text-gray-500 uppercase">Recebido</p>
                                      <p className="font-bold text-emerald-700 tabular-nums mt-0.5">{formatBRL(f.exec.valor_recebido)}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                                      <p className="text-[10px] font-bold text-gray-500 uppercase">Empenhado</p>
                                      <p className="font-bold text-slate-700 tabular-nums mt-0.5">{formatBRL(f.exec.valor_empenhado)}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                                      <p className="text-[10px] font-bold text-gray-500 uppercase">Liquidado</p>
                                      <p className="font-bold text-blue-700 tabular-nums mt-0.5">{formatBRL(f.exec.valor_liquidado)}</p>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                                      <p className="text-[10px] font-bold text-gray-500 uppercase">Pago</p>
                                      <p className="font-bold text-emerald-700 tabular-nums mt-0.5">{formatBRL(f.exec.valor_pago)}</p>
                                    </div>
                                  </div>
                                  <div className="text-xs text-gray-600 flex flex-wrap gap-x-4 gap-y-1 pt-1">
                                    <span><strong>Empenho:</strong> {f.exec.numero_empenho || '—'}</span>
                                    <span><strong>OB:</strong> {f.exec.ordem_bancaria || '—'}</span>
                                    <span><strong>Situação:</strong> {f.exec.situacao || '—'}</span>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-sm text-gray-400">—</p>
                              )}
                            </div>
                          </div>

                          {/* Bloco 3: Plano de Trabalho (3.8), Instrumentos (3.14) e Outros Documentos (3.15) */}
                          <div className="bg-white rounded-xl border border-gray-200/80 p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600 uppercase mb-2">
                                <ClipboardCheck size={14} className="text-blue-600" />
                                <span>3.8 Plano de Trabalho e Aprovação</span>
                              </div>
                              <p className="text-xs text-gray-700 mb-2">{f.planoStatus || '—'}</p>
                              {f.planoDocs.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {f.planoDocs.map((doc) => (
                                    <a
                                      key={doc.url}
                                      href={doc.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                                    >
                                      <FileText size={12} />
                                      {doc.title}
                                      <ExternalLink size={11} />
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600 uppercase mb-2">
                                <Info size={14} className="text-amber-600" />
                                <span>3.14 Instrumentos Vinculados</span>
                              </div>
                              <p className="text-xs text-gray-700 leading-relaxed">{f.instrumentos || '—'}</p>
                            </div>

                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600 uppercase mb-2">
                                <FolderOpen size={14} className="text-red-600" />
                                <span>3.15 Outros Documentos Relacionados</span>
                              </div>
                              {f.outrosDocs.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {f.outrosDocs.map((doc) => (
                                    <a
                                      key={doc.url}
                                      href={doc.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                                    >
                                      <FileText size={12} />
                                      {doc.title}
                                      <ExternalLink size={11} />
                                    </a>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-gray-400">—</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-4 border-t border-gray-100">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          startIndex={startIndex}
          endIndex={endIndex}
          total={total}
        />
      </div>
    </div>
  );
}

function DeclaracaoInexistencia({
  titulo,
  descricao,
  icon: Icon,
  colorClass,
}: {
  titulo: string;
  descricao: string;
  icon: React.ElementType;
  colorClass: string;
}) {
  return (
    <div className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-6 py-16 text-center flex flex-col items-center justify-center bg-gray-50/50">
        <div className={`w-16 h-16 ${colorClass} rounded-full flex items-center justify-center mb-4 border border-gray-200`}>
          <Icon size={28} className="text-gray-400" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{titulo}</h3>
        <p className="text-sm text-gray-600 max-w-lg leading-relaxed">{descricao}</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2">
          <Info size={14} className="text-blue-600 shrink-0" />
          <p className="text-xs text-blue-700 font-medium">
            Declaração atualizada em {new Date().toLocaleDateString('pt-BR')}.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function EmendasPage() {
  const today = useTodayDate();
  const [activeTab, setActiveTab] = useState<'federais' | 'estaduais' | 'execucao'>('federais');

  const [filters, setFilters] = useState<FilterValues>({ ano: '', mes: '', busca: '' });
  const [filtroAutor, setFiltroAutor] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');

  const [cadastroData, setCadastroData] = useState<CadastroEmendaRow[]>([]);
  const [loading, setLoading] = useState(false);

  const supabase = createBrowserClient();
  const filterKey = `${filters.ano}-${filters.busca}-${filtroAutor}-${filtroTipo}`;
  const hasActiveFilters = !!(filters.ano || filters.busca || filtroAutor || filtroTipo);

  useEffect(() => {
    let cancelled = false;

    async function fetchCadastro() {
      setLoading(true);
      try {
        let query = supabase
          .schema('transparencia')
          .from('cadastro_emendas')
          .select('*');

        if (filters.ano) query = query.eq('ano', Number(filters.ano));
        if (filters.busca) {
          query = query.or(
            `numero_emenda.ilike.%${filters.busca}%` +
            `,objeto.ilike.%${filters.busca}%`
          );
        }
        if (filtroAutor) {
          query = query.ilike('parlamentar', `%${filtroAutor}%`);
        }

        const { data: result, error } = await query.order('ano', { ascending: false });

        if (cancelled) return;
        if (!error && result) {
          setCadastroData(result as CadastroEmendaRow[]);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const timer = setTimeout(fetchCadastro, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filters.ano, filters.busca, filtroAutor, supabase]);

  const handleChange = useCallback((field: 'ano' | 'mes' | 'busca', value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleClear = useCallback(() => {
    setFilters({ ano: '', mes: '', busca: '' });
    setFiltroAutor('');
    setFiltroTipo('');
  }, []);

  const isFederal = (parlamentar: string, row?: CadastroEmendaRow) => {
    const esfera = String(row?.raw_json?.esfera || '').toUpperCase();
    if (esfera === 'FEDERAL') return true;
    if (esfera === 'ESTADUAL' || esfera === 'MUNICIPAL') return false;
    const p = (parlamentar || '').toLowerCase();
    return (
      p.includes('federal') ||
      p.includes('senador') ||
      p.includes('sen.') ||
      p.includes('dep. fed') ||
      p.includes('bancada') ||
      p.includes('comissão') ||
      p.includes('pix') ||
      p.includes('marcelo castro') ||
      p.includes('júlio cesar') ||
      p.includes('jussara lima') ||
      p.includes('união')
    );
  };

  const applyClientFilters = useCallback(
    (rows: CadastroEmendaRow[]) => {
      let d = rows;
      if (filtroAutor) {
        const term = filtroAutor.toLowerCase();
        d = d.filter((c) => {
          const f = getEmendaFields(c);
          return (
            (f.parlamentar || '').toLowerCase().includes(term) ||
            (c.parlamentar || '').toLowerCase().includes(term) ||
            (f.partido || '').toLowerCase().includes(term)
          );
        });
      }
      if (filtroTipo) {
        const term = filtroTipo.toLowerCase();
        d = d.filter((c) => {
          const f = getEmendaFields(c);
          return (
            (f.modalidade || '').toLowerCase().includes(term) ||
            (f.objeto || '').toLowerCase().includes(term) ||
            (f.funcao || '').toLowerCase().includes(term)
          );
        });
      }
      if (filters.busca) {
        const term = filters.busca.toLowerCase();
        d = d.filter((c) => {
          const f = getEmendaFields(c);
          return (
            (f.objeto || '').toLowerCase().includes(term) ||
            (f.codigoIdentificador || '').toLowerCase().includes(term) ||
            (c.numero_emenda || '').toLowerCase().includes(term) ||
            (f.parlamentar || '').toLowerCase().includes(term) ||
            (f.credor || '').toLowerCase().includes(term)
          );
        });
      }
      return d;
    },
    [filtroAutor, filtroTipo, filters.busca]
  );

  const federaisData = useMemo(
    () => applyClientFilters(cadastroData.filter((c) => isFederal(c.parlamentar || '', c))),
    [cadastroData, applyClientFilters]
  );

  const estaduaisData = useMemo(
    () => applyClientFilters(cadastroData.filter((c) => !isFederal(c.parlamentar || '', c))),
    [cadastroData, applyClientFilters]
  );

  const executionFiltered = useMemo(() => {
    const filtered = applyClientFilters(cadastroData);
    return filtered
      .map((c) => {
        const f = getEmendaFields(c);
        const exec = f.exec;
        if (
          !exec ||
          (exec.valor_recebido == null &&
            exec.valor_empenhado == null &&
            exec.valor_liquidado == null &&
            exec.valor_pago == null &&
            !exec.numero_empenho)
        ) {
          return null;
        }
        return {
          id: c.id,
          ano: c.ano,
          numero_emenda: f.codigoIdentificador || c.numero_emenda || '—',
          modalidade: f.modalidade || '—',
          orgao_executor: f.orgaoExecutor || '—',
          credor: f.credor || '—',
          empenho: exec.numero_empenho || '—',
          valor_recebido: exec.valor_recebido,
          valor_empenhado: exec.valor_empenhado,
          valor_liquidado: exec.valor_liquidado,
          valor_pago: exec.valor_pago,
          situacao: exec.situacao || '—',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [cadastroData, applyClientFilters]);

  const execucaoColumns = [
    {
      header: 'Código/Nº da Emenda',
      accessor: 'numero_emenda',
      render: (val: string) => <span className="text-xs font-mono font-medium text-gray-800">{val || '—'}</span>,
    },
    {
      header: 'Modalidade',
      accessor: 'modalidade',
      render: (val: string) => <span className="text-xs font-medium text-gray-800">{val || '—'}</span>,
    },
    {
      header: 'Órgão Executor',
      accessor: 'orgao_executor',
      render: (val: string) => <span className="text-xs text-gray-700">{val || '—'}</span>,
    },
    {
      header: 'Credor',
      accessor: 'credor',
      render: (val: string) => <span className="text-xs text-gray-700 font-medium">{val || '—'}</span>,
    },
    {
      header: 'Nº Empenho',
      accessor: 'empenho',
      render: (val: string) => <span className="text-xs font-mono text-gray-700">{val || '—'}</span>,
    },
    {
      header: 'Recebido',
      accessor: 'valor_recebido',
      render: (val: number | null) => <span className="text-sm font-semibold text-emerald-700 tabular-nums">{formatBRL(val)}</span>,
    },
    {
      header: 'Empenhado',
      accessor: 'valor_empenhado',
      render: (val: number | null) => <span className="text-sm font-semibold text-purple-700 tabular-nums">{formatBRL(val)}</span>,
    },
    {
      header: 'Liquidado',
      accessor: 'valor_liquidado',
      render: (val: number | null) => <span className="text-sm font-semibold text-blue-700 tabular-nums">{formatBRL(val)}</span>,
    },
    {
      header: 'Pago',
      accessor: 'valor_pago',
      render: (val: number | null) => <span className="text-sm font-semibold text-emerald-600 tabular-nums">{formatBRL(val)}</span>,
    },
    {
      header: 'Situação',
      accessor: 'situacao',
      render: (val: string) => <span className="text-xs text-gray-600">{val || '—'}</span>,
    },
  ];

  const { anos: ANOS } = useAvailableYears('cadastro_emendas');

  return (
    <ContentPage
      title="Emendas Parlamentares"
      description="Recebimento e execução orçamentária e financeira de emendas parlamentares (incluindo transferências especiais), com identificação dos itens 3.1 a 3.15."
      lastUpdate={today}
    >
      <FilterPanel
        anos={ANOS}
        values={filters}
        onChange={handleChange}
        onClear={handleClear}
        hideMes
      >
        <div className="flex flex-wrap items-end gap-3 w-full mt-2">
          <div className="flex flex-col gap-1 sm:w-64">
            <label className="text-xs font-medium text-gray-600">Autor / Parlamentar</label>
            <input
              type="text"
              placeholder="Ex: Marcelo Castro, Júlio Cesar..."
              value={filtroAutor}
              onChange={(e) => setFiltroAutor(e.target.value)}
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300 transition-all"
            />
          </div>
          <div className="flex flex-col gap-1 sm:w-56">
            <label className="text-xs font-medium text-gray-600">Modalidade / Função / Objeto</label>
            <input
              type="text"
              placeholder="Filtrar por modalidade ou área..."
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300 transition-all"
            />
          </div>
          <p className="text-[11px] text-blue-700 font-medium flex items-center gap-1.5 mt-2 w-full">
            <AlertCircle size={14} />
            Exibição fiel aos documentos anexados (campos não informados nos documentos constam como &quot;—&quot;).
          </p>
        </div>
      </FilterPanel>

      {/* Abas */}
      <div className="mt-6 flex flex-wrap gap-1 border-b border-gray-200" role="tablist">
        <button
          onClick={() => setActiveTab('federais')}
          role="tab"
          aria-selected={activeTab === 'federais'}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'federais'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <Landmark size={16} />
          Emendas Federais Recebidas ({federaisData.length})
        </button>
        <button
          onClick={() => setActiveTab('estaduais')}
          role="tab"
          aria-selected={activeTab === 'estaduais'}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'estaduais'
              ? 'border-amber-600 text-amber-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <Building size={16} />
          Emendas Estaduais e Municipais ({estaduaisData.length})
        </button>
        <button
          onClick={() => setActiveTab('execucao')}
          role="tab"
          aria-selected={activeTab === 'execucao'}
          className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-colors ${
            activeTab === 'execucao'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <TrendingUp size={16} />
          Execução Orçamentária e Financeira ({executionFiltered.length})
        </button>
      </div>

      {activeTab === 'federais' && (
        <div role="tabpanel">
          {federaisData.length > 0 || loading ? (
            <EmendasExpandableTable
              data={federaisData}
              title="Emendas Federais Recebidas"
              loading={loading}
              paginationResetKey={filterKey}
            />
          ) : (
            <DeclaracaoInexistencia
              titulo="Aviso de Não Ocorrência"
              descricao={`No exercício de ${filters.ano || 'referência'} não foram encontrados repasses via emendas parlamentares federais para os filtros selecionados.`}
              icon={Landmark}
              colorClass="bg-blue-100"
            />
          )}
        </div>
      )}

      {activeTab === 'estaduais' && (
        <div role="tabpanel">
          {estaduaisData.length > 0 || loading ? (
            <EmendasExpandableTable
              data={estaduaisData}
              title="Emendas Estaduais e Municipais"
              loading={loading}
              paginationResetKey={filterKey}
              showOrigemBadge
            />
          ) : (
            <DeclaracaoInexistencia
              titulo="Aviso de Não Ocorrência"
              descricao={`No exercício de ${filters.ano || 'referência'} não foram recebidos repasses via emendas parlamentares estaduais ou municipais.`}
              icon={Building}
              colorClass="bg-amber-100"
            />
          )}
        </div>
      )}

      {activeTab === 'execucao' && (
        <div role="tabpanel">
          {executionFiltered.length > 0 ? (
            <DataTable
              columns={execucaoColumns}
              data={executionFiltered}
              title="Execução Orçamentária e Financeira"
              exportable
              loading={loading}
              paginationResetKey={filterKey}
              hasActiveFilters={hasActiveFilters}
            />
          ) : (
            <DeclaracaoInexistencia
              titulo="Aviso de Não Ocorrência"
              descricao={`Neste exercício de ${filters.ano || 'referência'}, não há registros com execução financeira detalhada nos documentos disponíveis.`}
              icon={TrendingUp}
              colorClass="bg-emerald-100"
            />
          )}
        </div>
      )}
    </ContentPage>
  );
}
