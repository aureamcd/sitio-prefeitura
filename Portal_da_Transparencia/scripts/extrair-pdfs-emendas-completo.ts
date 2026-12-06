import fs from "fs";
import path from "path";
import * as dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const pdfParseMod = require("pdf-parse");

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Supabase env vars missing.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: "transparencia" }
});

const OUT_PATH = "C:\\Users\\Áurea Letícia\\.gemini\\antigravity\\brain\\7236ed97-a8ff-4578-bb54-f2ec95afe861\\scratch\\emendas-auditoria.json";

async function extractPdfFromUrl(url: string, label: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { label, url, ok: false, error: `HTTP ${res.status}`, text: "", scanned_or_empty: true };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    let rawText = "";
    if (typeof pdfParseMod === "function") {
      const parsed = await pdfParseMod(buf);
      rawText = parsed?.text || "";
    } else if (typeof pdfParseMod?.default === "function") {
      const parsed = await pdfParseMod.default(buf);
      rawText = parsed?.text || "";
    } else if (pdfParseMod?.PDFParse) {
      const parser = new pdfParseMod.PDFParse({ data: buf });
      const parsed = await parser.getText();
      rawText = typeof parsed === "string" ? parsed : parsed?.text || "";
    }
    const text = rawText.replace(/\r/g, "").trim();
    return {
      label,
      url,
      ok: true,
      bytes: buf.length,
      textLength: text.length,
      scanned_or_empty: text.length < 30,
      text
    };
  } catch (err: any) {
    return {
      label,
      url,
      ok: false,
      error: err?.message || String(err),
      text: "",
      scanned_or_empty: true
    };
  }
}

async function main() {
  const { data: rows, error } = await supabase
    .from("cadastro_emendas")
    .select("*")
    .order("ano", { ascending: false })
    .order("numero_emenda", { ascending: true });

  if (error) {
    throw new Error(`Erro Supabase: ${error.message}`);
  }

  console.log(`📋 Total de emendas encontradas: ${rows?.length || 0}\n`);

  const results: any[] = [];
  for (let i = 0; i < (rows || []).length; i++) {
    const row = rows![i];
    const urlsToFetch: Array<{ label: string; url: string }> = [];
    const seen = new Set<string>();

    if (row.pdf_url) {
      urlsToFetch.push({ label: "Principal (pdf_url)", url: row.pdf_url });
      seen.add(row.pdf_url);
    }
    if (Array.isArray(row.raw_json?.anexos)) {
      for (const anexo of row.raw_json.anexos) {
        if (anexo?.url && !seen.has(anexo.url)) {
          urlsToFetch.push({ label: anexo.title || "Anexo", url: anexo.url });
          seen.add(anexo.url);
        }
      }
    }

    const pdfs = [];
    for (const item of urlsToFetch) {
      const extracted = await extractPdfFromUrl(item.url, item.label);
      pdfs.push(extracted);
      const status = extracted.ok
        ? extracted.scanned_or_empty
          ? `⚠️ VAZIO/ESCANEADO (${extracted.textLength} chars)`
          : `✅ OK (${extracted.textLength} chars)`
        : `❌ ERRO (${extracted.error})`;
      console.log(`[${i + 1}/${rows!.length}] ${row.ano} | ${row.numero_emenda} | ${item.label}: ${status}`);
    }

    if (urlsToFetch.length === 0) {
      console.log(`[${i + 1}/${rows!.length}] ${row.ano} | ${row.numero_emenda} | ⚠️ SEM PDF`);
    }

    results.push({
      id: row.id,
      ano: row.ano,
      numero_emenda: row.numero_emenda,
      parlamentar: row.parlamentar,
      objeto: row.objeto,
      beneficiario: row.beneficiario,
      valor_previsto: row.valor_previsto,
      pdf_url: row.pdf_url,
      empresa_codigo: row.empresa_codigo,
      empresa: row.empresa,
      raw_json: row.raw_json,
      pdfs
    });
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(results, null, 2), "utf8");
  console.log(`\n💾 Auditoria salva em: ${OUT_PATH}`);
}

main().catch((err) => {
  console.error("❌ Falha:", err);
  process.exit(1);
});
