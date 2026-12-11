import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

const TIPOS_PLANEJAMENTO = new Set([
  "PPA",
  "LDO",
  "LOA",
  "PLANO_ESTRATEGICO",
  "PROGRAMACAO_FINANCEIRA",
  "CRONOGRAMA_DESEMBOLSO",
  "METAS_BIMESTRAIS",
  "PARECER_CONTROLE_INTERNO",
  "CONTRIBUICOES_RPPS_FOLHA",
  "CONTRIBUICOES_RPPS_PARCELAMENTO",
  "PARECER_CONSELHO_FMAS",
]);

const SUBCATEGORIAS_PADRAO = new Set(["PPA", "LDO", "LOA", "RGF", "RREO"]);

function resolverCategoria(tipo?: string | null): string {
  const t = (tipo || "").trim().toUpperCase();
  if (TIPOS_PLANEJAMENTO.has(t)) return "PLANEJAMENTO_ORCAMENTARIO";
  return "PRESTACAO_CONTAS";
}

function resolverSubcategoria(tipo?: string | null): string | null {
  const t = (tipo || "").trim().toUpperCase();
  return SUBCATEGORIAS_PADRAO.has(t) ? t : null;
}

export async function GET() {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .schema("transparencia")
    .from("planejamento_documentos")
    .select(
      "id, categoria, subcategoria, tipo, exercicio, periodo, titulo, descricao, arquivo_url, arquivo_nome, orgao, data_publicacao, ordem, ativo, created_at"
    )
    .order("exercicio", { ascending: false })
    .order("ordem", { ascending: true })
    .order("data_publicacao", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const mappedData =
    data?.map((d) => ({
      ...d,
      ano: d.exercicio?.toString() ?? null,
      arquivo_r2_url: d.arquivo_url,
    })) || [];

  return NextResponse.json(mappedData);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = createServerClient();

    const tipo = (body.tipo || "").trim();
    if (!body.titulo?.trim() || !tipo || !body.exercicio) {
      return NextResponse.json(
        { error: "Campos obrigatórios: titulo, tipo e exercicio." },
        { status: 400 }
      );
    }

    const payload = {
      titulo: String(body.titulo).trim(),
      descricao: body.descricao ? String(body.descricao).trim() : null,
      tipo,
      categoria: body.categoria || resolverCategoria(tipo),
      subcategoria:
        body.subcategoria !== undefined ? body.subcategoria : resolverSubcategoria(tipo),
      exercicio: Number(body.exercicio),
      periodo: body.periodo ? String(body.periodo).trim() : null,
      data_publicacao: body.data_publicacao || null,
      arquivo_url: body.arquivo_url || null,
      arquivo_nome: body.arquivo_nome || null,
      orgao: body.orgao?.trim() || "Prefeitura Municipal de Padre Marcos",
      ordem: body.ordem !== undefined && body.ordem !== null ? Number(body.ordem) : 1,
      ativo: body.ativo !== undefined ? Boolean(body.ativo) : true,
    };

    const { data, error } = await supabase
      .schema("transparencia")
      .from("planejamento_documentos")
      .insert([payload])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, ...rest } = body;

    if (!id) {
      return NextResponse.json({ error: "ID do documento é obrigatório." }, { status: 400 });
    }

    const supabase = createServerClient();
    const tipo = rest.tipo !== undefined ? String(rest.tipo).trim() : undefined;

    const payload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (rest.titulo !== undefined) payload.titulo = String(rest.titulo).trim();
    if (rest.descricao !== undefined) payload.descricao = rest.descricao ? String(rest.descricao).trim() : null;
    if (tipo !== undefined) {
      payload.tipo = tipo;
      payload.categoria = rest.categoria || resolverCategoria(tipo);
      payload.subcategoria =
        rest.subcategoria !== undefined ? rest.subcategoria : resolverSubcategoria(tipo);
    }
    if (rest.exercicio !== undefined) payload.exercicio = Number(rest.exercicio);
    if (rest.periodo !== undefined) payload.periodo = rest.periodo ? String(rest.periodo).trim() : null;
    if (rest.data_publicacao !== undefined) payload.data_publicacao = rest.data_publicacao || null;
    if (rest.arquivo_url !== undefined) payload.arquivo_url = rest.arquivo_url || null;
    if (rest.arquivo_nome !== undefined) payload.arquivo_nome = rest.arquivo_nome || null;
    if (rest.orgao !== undefined) payload.orgao = rest.orgao?.trim() || null;
    if (rest.ordem !== undefined) payload.ordem = Number(rest.ordem) || 1;
    if (rest.ativo !== undefined) payload.ativo = Boolean(rest.ativo);

    const { data, error } = await supabase
      .schema("transparencia")
      .from("planejamento_documentos")
      .update(payload)
      .eq("id", String(id))
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    let id = url.searchParams.get("id");
    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body?.id;
    }

    if (!id) {
      return NextResponse.json({ error: "ID do documento é obrigatório." }, { status: 400 });
    }

    const supabase = createServerClient();
    const { error } = await supabase
      .schema("transparencia")
      .from("planejamento_documentos")
      .delete()
      .eq("id", String(id));

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
