import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env.local") });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Variáveis SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY não encontradas em .env");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: "transparencia" }
});

const FIORILLI_BASE_URL = "https://contreina.padremarcos.pi.gov.br/transparencia/VersaoJson/Receitas";

interface Empresa {
  codigo: string;
  nome: string;
}

function limparCodigo(codigo: string): string {
  return String(codigo || "").replace(/\./g, "").trim();
}

function getNomeNivel(nivel: number): string {
  const map: Record<number, string> = {
    1: "Categoria",
    2: "Origem",
    3: "Espécie",
    4: "Rubrica",
    5: "Alínea",
    6: "Subalínea",
    7: "Detalhamento",
    8: "Desdobramento 2",
    9: "Desdobramento 3",
    10: "Analítica"
  };
  return map[nivel] || "Item";
}

function gerarCodigoPai(codigo: string): string | null {
  if (!codigo) return null;
  const partes = String(codigo).split(".");
  if (partes.length !== 5) return null;
  const pai = [...partes];
  for (let i = pai.length - 1; i >= 0; i--) {
    const valor = pai[i];
    if (valor !== "00" && valor !== "0" && valor !== "000") {
      pai[i] = "0".repeat(valor.length);
      for (let j = i + 1; j < pai.length; j++) {
        pai[j] = "0".repeat(pai[j].length);
      }
      break;
    }
  }
  const resultado = pai.join(".");
  if (resultado === codigo) return null;
  return resultado;
}

function parseValor(valor: string | number | null | undefined): number {
  if (!valor) return 0;
  if (typeof valor === "number") return valor;
  const limpo = String(valor).replace(/\./g, "").replace(",", ".");
  const numero = parseFloat(limpo);
  return isNaN(numero) ? 0 : Number(numero.toFixed(2));
}

function montarRegistroMensal(dadoApi: any, empresa: Empresa, ano: number, mes: number) {
  const codigoLimpo = limparCodigo(dadoApi.CODIGO);
  const nivel = parseInt(dadoApi.ORDEM, 10) || 8;
  const nomeNivel = getNomeNivel(nivel);
  const codigoPai = gerarCodigoPai(dadoApi.CODIGO);

  const padded = codigoLimpo.padEnd(10, "0");
  const categoria = padded.substring(0, 1);
  const origem = padded.substring(1, 2);
  const especie = padded.substring(2, 3);
  const rubrica = padded.substring(3, 4);
  const alinea = padded.substring(4, 6);
  const subalinea = padded.substring(6, 10);

  const prevInicial =
    empresa.codigo === "1" &&
    dadoApi.CODIGO === "1000.00.0.0.00" &&
    parseValor(dadoApi.PREVISAO_INICIAL) > parseValor(dadoApi.PREVISAO_ATUALIZADA)
      ? parseValor(dadoApi.PREVISAO_ATUALIZADA)
      : parseValor(dadoApi.PREVISAO_INICIAL);

  return {
    ano,
    mes,
    empresa: empresa.codigo,
    empresa_nome: empresa.nome,
    codigo_contabil: String(dadoApi.CODIGO || "").trim(),
    codigo_limpo: codigoLimpo,
    descricao: String(dadoApi.NOME || "").trim(),
    nivel,
    nome_nivel: nomeNivel,
    codigo_pai: codigoPai,
    categoria,
    origem,
    especie,
    rubrica,
    alinea,
    subalinea,
    has_children: false,
    is_analitica: nivel >= 7,
    fonte_stn: dadoApi.FONTESTN || "",
    fonte_recurso: dadoApi.FONTE || "",
    cod_aplicacao: dadoApi.VINCODIGO || "",
    previsto_inicial: prevInicial,
    previsto_atualizado: parseValor(dadoApi.PREVISAO_ATUALIZADA),
    arrecadado_periodo: parseValor(dadoApi.ARRECADADO_PERIODO),
    arrecadado_total: parseValor(dadoApi.ARRECADADO_TOTAL)
  };
}

async function buscarEmpresas(): Promise<Empresa[]> {
  const { data, error } = await supabase.from("empresas").select("codigo, nome").order("codigo");
  if (error || !data || data.length === 0) {
    return [
      { codigo: "1", nome: "PREFEITURA MUNICIPAL DE PADRE MARCOS" },
      { codigo: "3", nome: "FUNDO MUNICIPAL DE SAÚDE" },
      { codigo: "4", nome: "FUNDEB" },
      { codigo: "5", nome: "FMAS" },
      { codigo: "6", nome: "HOSPITAL" },
      { codigo: "7", nome: "RPPS" },
      { codigo: "8", nome: "DIREITOS DA CRIANÇA" },
      { codigo: "9", nome: "MEIO AMBIENTE" },
      { codigo: "10", nome: "CULTURA" }
    ];
  }
  return data
    .filter((e: any) => String(e.codigo) !== "2")
    .map((e: any) => ({ codigo: String(e.codigo), nome: e.nome }));
}

async function verificarTabelaExiste(): Promise<boolean> {
  const { error } = await supabase.from("receitas_mensais").select("id").limit(1);
  if (error) {
    const msg = (error.message || "").toLowerCase();
    if (error.code === "42P01" || msg.includes("does not exist") || msg.includes("could not find the table")) {
      return false;
    }
    throw new Error(`Erro ao verificar tabela receitas_mensais: ${error.message}`);
  }
  return true;
}

async function fetchMesContreina(ano: number, mes: number, empresa: string): Promise<any[] | null> {
  const mesStr = String(mes).padStart(2, "0");
  const lastDay = String(new Date(ano, mes, 0).getDate()).padStart(2, "0");
  const url = `${FIORILLI_BASE_URL}/?ConectarExercicio=${ano}&Listagem=ReceitaOrcamentaria&DiaInicioPeriodo=01&MesInicialPeriodo=${mesStr}&DiaFinalPeriodo=${lastDay}&MesFinalPeriodo=${mesStr}&Ano=${ano}&Empresa=${empresa}&MostraDadosConsolidado=False`;

  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const text = await res.text();
    const parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return null;
  }
}

export async function sincronizarMesReceitas(ano: number, mes: number, empresasList?: Empresa[]): Promise<number> {
  const empresas = empresasList || (await buscarEmpresas());
  let totalUpserted = 0;

  for (const emp of empresas) {
    const raw = await fetchMesContreina(ano, mes, emp.codigo);
    if (!raw || raw.length === 0) continue;

    // Deduplicate by codigo_contabil per (ano, mes, empresa) before upsert
    const dedupMap = new Map<string, any>();
    for (const item of raw) {
      if (!item.CODIGO) continue;
      const reg = montarRegistroMensal(item, emp, ano, mes);
      dedupMap.set(reg.codigo_contabil, reg);
    }

    const registros = Array.from(dedupMap.values());
    const CHUNK_SIZE = 200;
    for (let i = 0; i < registros.length; i += CHUNK_SIZE) {
      const chunk = registros.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase
        .from("receitas_mensais")
        .upsert(chunk, { onConflict: "ano,mes,empresa,codigo_contabil" });
      if (error) {
        throw new Error(`Erro upsert ${ano}/${mes} emp ${emp.codigo}: ${error.message}`);
      }
      totalUpserted += chunk.length;
    }
  }

  return totalUpserted;
}

function parseAnosFromArgs(argv: string[]): number[] {
  const agora = new Date();
  const anoAtual = agora.getFullYear();

  if (argv.includes("--all")) {
    return [2023, 2024, 2025, 2026];
  }
  const anosArg = argv.find((a) => a.startsWith("--anos="));
  if (anosArg) {
    return anosArg
      .replace("--anos=", "")
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n) && n >= 2020 && n <= 2030);
  }
  return [anoAtual];
}

async function runCli() {
  const tabelaOk = await verificarTabelaExiste();
  if (!tabelaOk) {
    console.error("\n⚠️ A tabela transparencia.receitas_mensais ainda não existe no Supabase.");
    console.error("👉 Execute o script Portal_da_Transparencia/scripts/db-setup-receitas-mensais.sql no SQL Editor do Supabase e rode este comando novamente.\n");
    process.exit(1);
  }

  const anos = parseAnosFromArgs(process.argv.slice(2));
  const agora = new Date();
  const anoAtual = agora.getFullYear();
  const mesAtual = agora.getMonth() + 1;
  const empresas = await buscarEmpresas();

  console.log(`\n🚀 Sincronizando receitas mensais para anos: ${anos.join(", ")} (${empresas.length} entidades)...`);

  let grandTotal = 0;
  for (const ano of anos) {
    const maxMes = ano === anoAtual ? mesAtual : 12;
    for (let mes = 1; mes <= maxMes; mes++) {
      const count = await sincronizarMesReceitas(ano, mes, empresas);
      grandTotal += count;
      console.log(`   ✅ ${ano}/${String(mes).padStart(2, "0")}: ${count} registros salvos`);
    }
  }

  console.log(`\n🎉 Concluído! Total de registros mensais sincronizados: ${grandTotal}\n`);
}

if (typeof process !== "undefined" && process.argv && process.argv[1] && process.argv[1].includes("sync-receitas-mensais")) {
  runCli()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Erro:", err);
      process.exit(1);
    });
}
