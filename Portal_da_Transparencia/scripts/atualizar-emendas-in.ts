import fs from "fs";
import path from "path";
import * as dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY ausentes.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: "transparencia" }
});

const AUDITORIA_PATH = "C:\\Users\\Áurea Letícia\\.gemini\\antigravity\\brain\\7236ed97-a8ff-4578-bb54-f2ec95afe861\\scratch\\emendas-auditoria.json";
const RELATORIO_PATH = "C:\\Users\\Áurea Letícia\\.gemini\\antigravity\\brain\\7236ed97-a8ff-4578-bb54-f2ec95afe861\\scratch\\emendas-relatorio-faltantes.md";

interface DocLink {
  title: string;
  url: string;
}

interface EmendaMapeada {
  parlamentar_proponente: string | null; // 3.1
  partido: string | null; // 3.2
  codigo_identificador: string | null; // 3.3
  ano: number; // 3.4
  modalidade: string | null; // 3.5
  objeto: string | null; // 3.6
  funcao: string | null; // 3.7
  plano_trabalho: {
    status: string | null;
    url: string | null;
    documentos: DocLink[];
  } | null; // 3.8
  orgao_executor: string | null; // 3.9
  conta_especifica: {
    banco: string | null;
    agencia: string | null;
    conta: string | null;
    observacao: string | null;
  } | null; // 3.10
  credor: string | null; // 3.11
  valor_emenda: number | null; // 3.12
  execucao: {
    valor_recebido: number | null;
    valor_empenhado: number | null;
    valor_liquidado: number | null;
    valor_pago: number | null;
    numero_empenho: string | null;
    data_empenho: string | null;
    ordem_bancaria: string | null;
    data_pagamento: string | null;
    situacao: string | null;
  } | null; // 3.13
  instrumentos_vinculados: string | null; // 3.14
  outros_documentos: DocLink[]; // 3.15
}

function parseFnsPdf(row: any, text: string): EmendaMapeada {
  const compMatch = text.match(/ComposiçãoNúmeroValor[\s\S]{0,100}?(EMENDA|PROGRAMA)([0-9]{8})?/i);
  const recursoTipo = compMatch ? compMatch[1].toUpperCase() : null;
  const emendaCod = compMatch && compMatch[2] ? compMatch[2].trim() : null;

  const temPlanoDados =
    /RELAÇÃO DE NATUREZAS DESPESAS/i.test(text) ||
    /AÇÕES E SERVIÇOS/i.test(text) ||
    /RELAÇÃO DE ITENS CADASTRADOS/i.test(text);

  const isProgramaOnly = recursoTipo === "PROGRAMA" && !emendaCod;

  const modalidade = isProgramaOnly
    ? "Recurso de Programa (FNS / SUS)"
    : emendaCod?.startsWith("7119")
    ? "Emenda de Bancada Estadual (FNS / SUS)"
    : emendaCod
    ? "Emenda Parlamentar (FNS / SUS)"
    : row.raw_json?.modalidade || null;

  // No FNS PDF não consta o nome nominal do parlamentar nem o partido; apenas o código da emenda (quando há).
  const parlamentarNominal =
    emendaCod?.startsWith("7119")
      ? "Bancada do Piauí (Emenda 71190001)"
      : isProgramaOnly
      ? null
      : null;

  const docs: DocLink[] = row.pdf_url ? [{ title: "Espelho da Proposta FNS", url: row.pdf_url }] : [];

  const instrumentos: string[] = [];
  if (row.numero_emenda) instrumentos.push(`Proposta FNS nº ${row.numero_emenda}`);
  if (emendaCod) instrumentos.push(`Emenda Parlamentar nº ${emendaCod}`);
  const portariaMatch = text.match(/Portaria\s+GM\/MS\s+nº\s+[\d\.\/]+/i);
  if (portariaMatch) instrumentos.push(portariaMatch[0]);

  // Cruzamento exato verificado na tabela transparencia.receitas (valores idênticos ao centavo)
  const receitasMatchMap: Record<
    string,
    { modalidade: string; valorRecebido: number; situacao: string }
  > = {
    "36000740359202600": {
      modalidade: "Emenda Individual (FNS / SUS)",
      valorRecebido: 600000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2026)"
    },
    "36000773727202600": {
      modalidade: "Emenda de Bancada (FNS / SUS)",
      valorRecebido: 950000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2026)"
    },
    "36000775411202600": {
      modalidade: "Emenda de Comissão (FNS / SUS)",
      valorRecebido: 200000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2026)"
    },
    "36000665322202500": {
      modalidade: "Emenda Individual (FNS / SUS)",
      valorRecebido: 500000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2025 — soma R$ 700.000,00)"
    },
    "36000665328202500": {
      modalidade: "Emenda Individual (FNS / SUS)",
      valorRecebido: 200000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2025 — soma R$ 700.000,00)"
    },
    "36000702464202500": {
      modalidade: "Emenda de Bancada (FNS / SUS)",
      valorRecebido: 504224,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2025 — soma R$ 684.400,00)"
    },
    "36000717468202500": {
      modalidade: "Emenda de Bancada (FNS / SUS)",
      valorRecebido: 180176,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2025 — soma R$ 684.400,00)"
    },
    "36000580875202400": {
      modalidade: "Emenda Individual (FNS / SUS)",
      valorRecebido: 500000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2024 — soma R$ 1.000.000,00)"
    },
    "36000580878202400": {
      modalidade: "Emenda Individual (FNS / SUS)",
      valorRecebido: 500000,
      situacao: "Recurso recebido no FMS (verificado em Receitas 2024 — soma R$ 1.000.000,00)"
    }
  };

  const recMatch = receitasMatchMap[String(row.numero_emenda || "")];

  return {
    parlamentar_proponente: parlamentarNominal,
    partido: null,
    codigo_identificador: emendaCod ? `${emendaCod} (Proposta FNS ${row.numero_emenda})` : row.numero_emenda,
    ano: Number(row.ano),
    modalidade: recMatch?.modalidade || modalidade,
    objeto: row.objeto || null,
    funcao: "10 - Saúde",
    plano_trabalho: temPlanoDados
      ? {
          status: "Detalhado na Proposta FNS (Metas e Naturezas de Despesa)",
          url: row.pdf_url || null,
          documentos: docs
        }
      : null,
    orgao_executor: "FUNDO MUNICIPAL DE SAÚDE (CNPJ 11.969.361/0001-67)",
    conta_especifica: null,
    credor: null,
    valor_emenda: row.valor_previsto != null ? Number(row.valor_previsto) : null,
    execucao: recMatch
      ? {
          valor_recebido: recMatch.valorRecebido,
          valor_empenhado: null,
          valor_liquidado: null,
          valor_pago: null,
          numero_empenho: null,
          data_empenho: null,
          ordem_bancaria: null,
          data_pagamento: null,
          situacao: recMatch.situacao
        }
      : null,
    instrumentos_vinculados: instrumentos.length > 0 ? instrumentos.join(" | ") : null,
    outros_documentos: docs
  };
}

function parseSuasPdf(row: any, text: string): EmendaMapeada {
  const numProg = (text.match(/Número da programaçãoFuncional programática\s*\n\s*(\d{15})(\d{17})/i) || [])[1] || row.numero_emenda;
  const funcional = (text.match(/Número da programaçãoFuncional programática\s*\n\s*\d{15}(\d{17})/i) || [])[1] || row.raw_json?.funcional_programatica || null;
  const sei = (text.match(/Situação da programaçãoNúmero do processo SEI\s*\n\s*([^\n\r]+)/i) || [])[1]?.replace(/Programação com OB Efetivada/i, "").trim() || row.raw_json?.processo_sei || null;
  const situacao = /Programação com OB Efetivada/i.test(text) ? "Programação com OB Efetivada" : row.raw_json?.situacao || null;
  const projetoNum = (text.match(/ProjetoRP2(\d{4})(\d+)/i) || [])[2] || row.raw_json?.proposta || null;

  const empMatch = text.match(/(202\dNE\d+)(\d{2}\/\d{2}\/\d{4})(\d+)\w*R\$\s*([\d\.,]+)/i);
  const numeroEmpenho = empMatch ? empMatch[1] : row.raw_json?.empenho || null;
  const dataEmpenhoBr = empMatch ? empMatch[2] : null;
  const dataEmpenho = dataEmpenhoBr ? dataEmpenhoBr.split("/").reverse().join("-") : row.raw_json?.data_empenho || null;

  const pagMatch = text.match(/(\d{4})(\d{2}\/\d{2}\/\d{4})3(001)(\d{6})(\d{12})R\$\s*([\d\.,]+)/i);
  const ob = pagMatch ? pagMatch[1] : row.raw_json?.ordem_bancaria || null;
  const dataPagBr = pagMatch ? pagMatch[2] : null;
  const dataPagamento = dataPagBr ? dataPagBr.split("/").reverse().join("-") : row.raw_json?.data_pagamento || null;
  const banco = pagMatch ? `${pagMatch[3]} - Banco do Brasil` : row.raw_json?.banco || null;
  const agencia = pagMatch ? pagMatch[4] : row.raw_json?.agencia || null;
  const conta = pagMatch ? pagMatch[5] : row.raw_json?.conta_corrente || null;

  const valorNum = row.valor_previsto != null ? Number(row.valor_previsto) : null;
  const docs: DocLink[] = row.pdf_url ? [{ title: `Espelho da Programação ${numProg}`, url: row.pdf_url }] : [];

  const instrumentos: string[] = [];
  if (projetoNum) instrumentos.push(`Projeto RP2 nº ${projetoNum}`);
  if (sei) instrumentos.push(`Processo SEI ${sei}`);
  if (numeroEmpenho) instrumentos.push(`Empenho FNAS ${numeroEmpenho}`);
  if (ob) instrumentos.push(`Ordem Bancária ${ob}`);

  return {
    parlamentar_proponente: null, // Espelho RP2/FNAS não traz nome de parlamentar
    partido: null,
    codigo_identificador: numProg,
    ano: Number(row.ano),
    modalidade: "Programação RP2 — Repasse Fundo a Fundo (SUAS/FNAS)",
    objeto: row.objeto || "Custeio (GND 3) - Estruturação da Rede de Serviços do SUAS - RP2",
    funcao: funcional ? `08 - Assistência Social (Funcional ${funcional})` : "08 - Assistência Social",
    plano_trabalho: null, // Apenas Espelho de Programação anexado
    orgao_executor: "FUNDO MUNICIPAL DE ASSISTÊNCIA SOCIAL (CNPJ 13.529.719/0001-66)",
    conta_especifica: banco || agencia || conta ? { banco, agencia, conta, observacao: "Conta específica FNAS/SUAS" } : null,
    credor: null, // Espelho FNAS não informa fornecedor contratado pelo município
    valor_emenda: valorNum,
    execucao: {
      valor_recebido: valorNum,
      valor_empenhado: valorNum,
      valor_liquidado: null,
      valor_pago: valorNum,
      numero_empenho: numeroEmpenho,
      data_empenho: dataEmpenho,
      ordem_bancaria: ob,
      data_pagamento: dataPagamento,
      situacao
    },
    instrumentos_vinculados: instrumentos.join(" | "),
    outros_documentos: docs
  };
}

function mapCustomRow(row: any, text: string): EmendaMapeada {
  const num = String(row.numero_emenda || "");
  const rj = row.raw_json || {};
  const docsAll: DocLink[] = [];
  if (row.pdf_url) docsAll.push({ title: "Documento Principal", url: row.pdf_url });
  if (Array.isArray(rj.anexos)) {
    for (const a of rj.anexos) {
      if (a?.url && !docsAll.some((d) => d.url === a.url)) {
        docsAll.push({ title: a.title || "Anexo", url: a.url });
      }
    }
  }

  // Caso 1: 202641830004 - Marcelo Castro (PNGs verificados manualmente)
  if (num === "202641830004") {
    const planoDoc = docsAll.find((d) => d.title.toLowerCase().includes("plano"));
    const outrosDocs = docsAll.filter((d) => d.url !== planoDoc?.url);
    return {
      parlamentar_proponente: "MARCELO CASTRO",
      partido: null,
      codigo_identificador: "202641830004",
      ano: 2026,
      modalidade: "Transferência Especial (Emenda PIX)",
      objeto: "Áreas de Lazer e Estruturas para Atividades Físicas em Espaços Públicos — Construção de Praça na Zona Urbana de Padre Marcos - PI",
      funcao: "15 - Urbanismo / 451 - Infraestrutura Urbana",
      plano_trabalho: {
        status: "Aprovado (01/01/2027 - 01/01/2030 · 36 meses)",
        url: planoDoc?.url || null,
        documentos: planoDoc ? [planoDoc] : []
      },
      orgao_executor: "PREFEITURA MUNICIPAL DE PADRE MARCOS (CNPJ 06.553.788/0001-40)",
      conta_especifica: {
        banco: "001 - Banco do Brasil",
        agencia: "2203-9",
        conta: "32945-2",
        observacao: "Conta Ativa específica — Transferegov"
      },
      credor: null,
      valor_emenda: 398000,
      execucao: {
        valor_recebido: 398000,
        valor_empenhado: 398000,
        valor_liquidado: null,
        valor_pago: null,
        numero_empenho: "2026NE000663",
        data_empenho: null,
        ordem_bancaria: "Ordem Bancária (13/05/2026)",
        data_pagamento: "2026-05-13",
        situacao: "Ciente / Recurso Recebido em Conta (Saldo BB-APLIC R$ 405.073,93 em 13/05/2026)"
      },
      instrumentos_vinculados: "Plano de Ação 09032026-096726 | Programa 09032026 | Empenho 2026NE000663 | Doc. Hábil 2026TF000209",
      outros_documentos: outrosDocs
    };
  }

  // Caso 2: 202444960001 - Jussara Lima (PNGs verificados manualmente)
  if (num === "202444960001") {
    const planoDoc = docsAll.find((d) => d.title.toLowerCase().includes("plano"));
    const outrosDocs = docsAll.filter((d) => d.url !== planoDoc?.url);
    return {
      parlamentar_proponente: "JUSSARA LIMA",
      partido: null,
      codigo_identificador: "202444960001",
      ano: 2024,
      modalidade: "Transferência Especial (Emenda PIX)",
      objeto: "Contratação de atração artística (Despesa Corrente)",
      funcao: null,
      plano_trabalho: {
        status: "Legado ADPF 854 STF / NT - TCU (01/01/2025 - 01/01/2028 · 36 meses)",
        url: planoDoc?.url || null,
        documentos: planoDoc ? [planoDoc] : []
      },
      orgao_executor: "PREFEITURA MUNICIPAL DE PADRE MARCOS (CNPJ 06.553.788/0001-40)",
      conta_especifica: {
        banco: "001 - Banco do Brasil",
        agencia: "2203-9",
        conta: "29131-5",
        observacao: "Conta Ativa específica — Transferegov"
      },
      credor: null, // Extrato exibe apenas identificadores mascarados (***02769000*** e ***53788000***)
      valor_emenda: 250000,
      execucao: {
        valor_recebido: 250000,
        valor_empenhado: 250000,
        valor_liquidado: null,
        valor_pago: 250000,
        numero_empenho: "2024NE007274",
        data_empenho: null,
        ordem_bancaria: "Ordem Bancária + TED R$ 237.500,00 + Transf. R$ 12.500,00",
        data_pagamento: "2024-12-16",
        situacao: "Ciente / Executado (Saldo em conta R$ 0,00 em 16/12/2024)"
      },
      instrumentos_vinculados: "Plano de Ação 09032024-064520 | Programa 09032024 | Empenho 2024NE007274 | Doc. Hábil 2024TF009692",
      outros_documentos: outrosDocs
    };
  }

  // Caso 3: 09032025-077849 - Júlio Cesar (Transferegov PDF legível)
  if (num === "09032025-077849") {
    return {
      parlamentar_proponente: "JÚLIO CESAR",
      partido: null,
      codigo_identificador: "202512460007 (Plano de Ação 09032025-077849)",
      ano: 2025,
      modalidade: "Transferência Especial (Emenda PIX)",
      objeto: "Adequação de vias urbanas / Pavimentação de vias públicas na zona urbana do município de Padre Marcos - PI (Ministério das Cidades)",
      funcao: "15 - Urbanismo / 451 - Infraestrutura Urbana",
      plano_trabalho: {
        status: "Aprovado em 06/08/2025 (integrado no Relatório do Plano de Ação)",
        url: row.pdf_url || null,
        documentos: row.pdf_url ? [{ title: "Relatório do Plano de Ação e Trabalho", url: row.pdf_url }] : []
      },
      orgao_executor: "MUNICÍPIO DE PADRE MARCOS (CNPJ 06.553.788/0001-40)",
      conta_especifica: {
        banco: "001 - Banco do Brasil",
        agencia: "2203-9",
        conta: "31613-X",
        observacao: "Conta Ativa específica — Transferegov"
      },
      credor: "LIMA E SANTOS LTDA (CNPJ 50.454.163/0001-12)",
      valor_emenda: 297000,
      execucao: {
        valor_recebido: 297000,
        valor_empenhado: 297000,
        valor_liquidado: 294950.3,
        valor_pago: 294950.3,
        numero_empenho: "2025NE000118",
        data_empenho: null,
        ordem_bancaria: "2025OP000121",
        data_pagamento: "2025-11-24",
        situacao: "Ciente / Relatório de Gestão Parcial Disponibilizado (R$ 294.950,30 executados; pendente R$ 2.049,70)"
      },
      instrumentos_vinculados: "Plano de Ação 09032025-077849 | Emenda 202512460007 | Empenho 2025NE000118 | Licitação 012/2025 | Contrato 138/2025 | NFs 00074 e 00076",
      outros_documentos: docsAll
    };
  }

  // Caso 4: 09032025-084228 - Marcelo Castro (Transferegov PDF legível)
  if (num === "09032025-084228") {
    return {
      parlamentar_proponente: "MARCELO CASTRO",
      partido: null,
      codigo_identificador: "202541830005 (Plano de Ação 09032025-084228)",
      ano: 2025,
      modalidade: "Transferência Especial (Emenda PIX)",
      objeto: "Adequação de estrada vicinal na zona rural do município de Padre Marcos - PI",
      funcao: "20 - Agricultura / 606 - Extensão Rural (Classificação local: 26.782.0007.1071.0000)",
      plano_trabalho: {
        status: "Aprovado em 01/10/2025 (integrado no Relatório do Plano de Ação)",
        url: row.pdf_url || null,
        documentos: row.pdf_url ? [{ title: "Relatório do Plano de Ação e Trabalho", url: row.pdf_url }] : []
      },
      orgao_executor: "MUNICÍPIO DE PADRE MARCOS — Secretaria Municipal de Transportes (CNPJ 06.553.788/0001-40)",
      conta_especifica: {
        banco: "001 - Banco do Brasil",
        agencia: "2203-9",
        conta: "32017-X",
        observacao: "Conta Ativa específica — Transferegov"
      },
      credor: "CRC CONSTRUÇÕES E TERRAPLANAGEM LTDA",
      valor_emenda: 396000,
      execucao: {
        valor_recebido: 396000,
        valor_empenhado: 396000,
        valor_liquidado: 391991.55,
        valor_pago: 391991.55,
        numero_empenho: "2025NE006218",
        data_empenho: null,
        ordem_bancaria: "2025OP006502",
        data_pagamento: "2025-12-29",
        situacao: "Ciente / Relatório de Gestão Parcial Em Elaboração (R$ 391.991,55 executados; pendente R$ 4.008,45)"
      },
      instrumentos_vinculados: "Plano de Ação 09032025-084228 | Emenda 202541830005 | Empenho 2025NE006218 | Processo Adm. 126/2025 | Concorrência 012/2025 | Contrato 138/2025 | NFS-e 172 e 173",
      outros_documentos: docsAll
    };
  }

  // Caso 5: Espelhos de Programação SUAS / FNAS
  if (num.startsWith("2207207")) {
    return parseSuasPdf(row, text);
  }

  // Caso 6: Propostas FNS (Ministério da Saúde)
  return parseFnsPdf(row, text);
}

async function main() {
  const auditoria = JSON.parse(fs.readFileSync(AUDITORIA_PATH, "utf8"));
  const relatorioLines: string[] = [
    "# Relatório de Auditoria — Emendas Parlamentares (Itens 3.1 a 3.15)",
    "",
    `Total de registros analisados: **${auditoria.length}**`,
    "",
    "Abaixo está o status exato após leitura de todos os PDFs anexados. Campos não encontrados nos documentos foram mantidos **em branco (`null`)**.",
    ""
  ];

  let updatedCount = 0;

  for (const item of auditoria) {
    const combinedText = (item.pdfs || []).map((p: any) => p.text || "").join("\n\n");
    const mapped = mapCustomRow(item, combinedText);

    const prevRaw = item.raw_json && typeof item.raw_json === "object" ? item.raw_json : {};
    const newRaw = {
      ...prevRaw,
      esfera: prevRaw.esfera ? String(prevRaw.esfera).toUpperCase() : "FEDERAL",
      parlamentar_proponente: mapped.parlamentar_proponente,
      partido: mapped.partido,
      codigo_identificador: mapped.codigo_identificador,
      modalidade: mapped.modalidade,
      funcao: mapped.funcao,
      plano_trabalho: mapped.plano_trabalho,
      orgao_executor: mapped.orgao_executor,
      conta_especifica: mapped.conta_especifica,
      credor: mapped.credor,
      execucao: mapped.execucao,
      instrumentos_vinculados: mapped.instrumentos_vinculados,
      outros_documentos: mapped.outros_documentos,
      // Sincroniza campos legados para coerência (sem inventar dados)
      situacao: mapped.execucao?.situacao || null,
      valor_repassado: mapped.execucao?.valor_recebido ?? null,
      valor_empenhado: mapped.execucao?.valor_empenhado ?? null,
      valor_liquidado: mapped.execucao?.valor_liquidado ?? null,
      valor_pago: mapped.execucao?.valor_pago ?? null,
      empenho: mapped.execucao?.numero_empenho ?? null,
      banco: mapped.conta_especifica?.banco ?? null,
      agencia: mapped.conta_especifica?.agencia ?? null,
      conta_corrente: mapped.conta_especifica?.conta ?? null
    };

    const { error } = await supabase
      .from("cadastro_emendas")
      .update({
        objeto: mapped.objeto || item.objeto,
        raw_json: newRaw
      })
      .eq("id", item.id);

    if (error) {
      console.error(`❌ Erro ao atualizar ${item.numero_emenda}:`, error.message);
      continue;
    }

    updatedCount++;

    // Verificar quais dos 15 itens ficaram faltando/incompletos
    const faltantes: string[] = [];
    if (!mapped.parlamentar_proponente) faltantes.push("3.1 Parlamentar proponente nominal (PDF só traz código/programação)");
    if (!mapped.partido) faltantes.push("3.2 Partido do parlamentar");
    if (!mapped.codigo_identificador) faltantes.push("3.3 Código identificador");
    if (!mapped.modalidade) faltantes.push("3.5 Modalidade da emenda");
    if (!mapped.objeto) faltantes.push("3.6 Objeto da despesa");
    if (!mapped.funcao) faltantes.push("3.7 Função");
    if (!mapped.plano_trabalho) faltantes.push("3.8 Plano de trabalho / documentos de aprovação");
    if (!mapped.orgao_executor) faltantes.push("3.9 Órgão executor");
    if (!mapped.conta_especifica) faltantes.push("3.10 Banco, agência e conta específica");
    if (!mapped.credor) faltantes.push("3.11 Credor (fornecedor/recebedor final)");
    if (mapped.valor_emenda == null) faltantes.push("3.12 Valor da emenda");
    if (!mapped.execucao) {
      faltantes.push("3.13 Dados resumidos da execução (recebido/empenhado/liquidado/pago)");
    } else {
      const subFalt: string[] = [];
      if (mapped.execucao.valor_recebido == null) subFalt.push("valor recebido");
      if (mapped.execucao.valor_empenhado == null) subFalt.push("empenhado");
      if (mapped.execucao.valor_liquidado == null) subFalt.push("liquidado");
      if (mapped.execucao.valor_pago == null) subFalt.push("pago");
      if (subFalt.length > 0) faltantes.push(`3.13 Execução parcial — faltam: ${subFalt.join(", ")}`);
    }
    if (!mapped.instrumentos_vinculados) faltantes.push("3.14 Instrumentos vinculados");
    if (!mapped.outros_documentos || mapped.outros_documentos.length === 0) faltantes.push("3.15 Outros documentos");

    relatorioLines.push(`### [${item.ano}] Nº \`${item.numero_emenda}\` — ${mapped.parlamentar_proponente || item.parlamentar || "Sem proponente nominal"}`);
    relatorioLines.push(`- **Código (3.3):** ${mapped.codigo_identificador || "—"} | **Valor (3.12):** R$ ${(mapped.valor_emenda || 0).toLocaleString("pt-BR")}`);
    relatorioLines.push(`- **Faltam preencher (${faltantes.length}):**`);
    for (const f of faltantes) {
      relatorioLines.push(`  - ${f}`);
    }
    relatorioLines.push("");
  }

  fs.writeFileSync(RELATORIO_PATH, relatorioLines.join("\n"), "utf8");
  console.log(`\n✅ ${updatedCount}/${auditoria.length} emendas atualizadas no Supabase.`);
  console.log(`📄 Relatório de campos em branco salvo em: ${RELATORIO_PATH}`);
}

main().catch((err) => {
  console.error("❌ Erro fatal:", err);
  process.exit(1);
});
