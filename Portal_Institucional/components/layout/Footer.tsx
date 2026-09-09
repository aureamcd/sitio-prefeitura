"use client";

import Link from "next/link";
import Image from "next/image";
import { JSX, useState, useEffect } from "react";
import {
  MapPin, Phone, Mail, Building2, TrendingUp, DollarSign,
  Gavel, Users, FileBarChart, HardHat, Handshake, Info,
  MessageSquare, HelpCircle, ShieldCheck, Scale, LibraryBig, FileText
} from "lucide-react";

import { FaInstagram } from "react-icons/fa";

export default function TransparencyFooter(): JSX.Element {
  const [dataAtualizacao, setDataAtualizacao] = useState<string>("Carregando...");

  useEffect(() => {
    async function buscarData() {
      try {
        const res = await fetch("/api/status/ultima-atualizacao");
        if (res.ok) {
          const json = await res.json();
          if (json.date) {
            setDataAtualizacao(json.date);
            return;
          }
        }
      } catch (e) {
        // Fallback em caso de erro
      }
      setDataAtualizacao("04/05/2026");
    }
    buscarData();
  }, []);

  const linkListClass = "space-y-2 text-xs text-gray-200";
  const colHeadClass = "font-bold text-[#FFE066] text-sm mb-4 border-b border-white/20 pb-1 uppercase tracking-wider";

  return (
    <footer
      aria-labelledby="footer-title"
      className="bg-[#173572] text-white"
    >
      <h2 id="footer-title" className="sr-only">
        Rodapé institucional do Sítio Oficial da Prefeitura de Padre Marcos e do Portal da Transparência
      </h2>

      {/* Faixa Brasil */}
      <div className="flex h-[3px]">
        <div className="flex-1 bg-[#009c3b]" />
        <div className="flex-1 bg-[#ffdf00]" />
        <div className="flex-1 bg-[#cc0000]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_1fr] gap-8 items-start">

        {/* 1️⃣ DADOS INSTITUCIONAIS com logo como ícone */}
        <div className="space-y-3">
          {/* Logo + título lado a lado */}
          <div className="flex items-center border-b border-white/20 mb-4">
            <Image
              src="/2.svg"
              alt="Brasão do Município de Padre Marcos"
              width={70}
              height={70}
              className="w-[70px] h-[70px] object-contain shrink-0 
    [filter:drop-shadow(1.5px_0_0_white)_drop-shadow(-1.5px_0_0_white)_drop-shadow(0_1.5px_0_white)_drop-shadow(0_-1.5px_0_white)]"
            />
            <h3 className="font-bold text-[#FFE066] text-sm uppercase tracking-wider leading-tight">
              Prefeitura Municipal de<br />Padre Marcos
            </h3>
          </div>

          <ul className="space-y-2 text-xs text-gray-200">
            <li className="flex items-start gap-2">
              <Building2 size={14} className="text-white/60 mt-0.5 shrink-0" />
              <span>CNPJ: 06.553.788/0001-40</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin size={14} className="text-white/60 mt-0.5 shrink-0" />
              <span>Rua Anfrísio Macedo, nº 150 – Centro<br />Padre Marcos - PI</span>
            </li>

            <li className="flex items-start gap-2">
              <Phone size={14} className="text-white/60 mt-0.5 shrink-0" />
              <span>(89) 98116-0296</span>
            </li>

            <li className="flex items-start gap-2">
              <Building2 size={14} className="text-white/60 mt-0.5 shrink-0" />
              <span>
                Atendimento ao público: Seg a Sex, 8h às 12h
              </span>
            </li>
            <li>
              <a
                href="mailto:prefeitura@padremarcos.pi.gov.br"
                className="flex items-center gap-2 text-[#FFE066] hover:underline underline-offset-2 font-medium"
              >
                <Mail size={14} />
                prefeitura@padremarcos.pi.gov.br
              </a>
            </li>
          </ul>

          {/* REDES SOCIAIS (Micro Destaque) */}
          <div className="pt-6 border-t border-white/10">
            <p className="text-[10px] uppercase tracking-widest text-gray-400 mb-3 font-bold">
              Acompanhe a Prefeitura nas redes sociais
            </p>
            <div className="flex gap-3">
              <a
                href="https://www.instagram.com/prefeituradepadremarcos?igsh=MWc3OHo2bmNuaHV1Nw=="
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram oficial da Prefeitura de Padre Marcos"
                className="p-2 bg-white/5 rounded-lg hover:bg-[#FFE066] hover:text-[#173572] transition-all duration-300"
              >
                <FaInstagram size={18} />
              </a>
            </div>
          </div>
        </div>

        {/* 2️⃣ TRANSPARÊNCIA */}
        <nav aria-labelledby="footer-transparencia">
          <h3 id="footer-transparencia" className={colHeadClass}>
            Transparência
          </h3>
          <ul className={linkListClass}>
            {[
              { href: "https://transparencia.padremarcos.pi.gov.br/", label: "Portal", icon: TrendingUp },
              { href: "https://transparencia.padremarcos.pi.gov.br/S2-Execucao_Orc_e_Fin/receitas", label: "Receitas", icon: DollarSign },
              { href: "https://transparencia.padremarcos.pi.gov.br/S2-Execucao_Orc_e_Fin/despesas", label: "Despesas", icon: DollarSign },
              { href: "https://transparencia.padremarcos.pi.gov.br/S3-Compras_Cont_e_Conven/licitacoes", label: "Licitações e Contratos", icon: Gavel },
              { href: "https://transparencia.padremarcos.pi.gov.br/transparencia/recursos-humanos/servidores", label: "Recursos Humanos", icon: Users },
              { href: "https://transparencia.padremarcos.pi.gov.br/transparencia/relatorios", label: "Relatórios e Contas", icon: FileBarChart },
              { href: "https://transparencia.padremarcos.pi.gov.br/transparencia/obras", label: "Obras", icon: HardHat },
              { href: "https://transparencia.padremarcos.pi.gov.br/transparencia/transferencias", label: "Convênios", icon: Handshake },
            ].map((item) => (
              <li key={item.href}>
                <a href={item.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white hover:pl-1 transition-all">
                  <item.icon size={14} className="text-white/60" />
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* 3️⃣ ACESSO À INFORMAÇÃO */}
        <nav aria-labelledby="footer-lai">
          <h3 id="footer-lai" className={colHeadClass}>
            Acesso à Informação
          </h3>
          <ul className={linkListClass}>
            {[
              { href: "/acesso-informacao", label: "Acesso à Informação", icon: LibraryBig },
              { href: "/esic", label: "e-SIC (Solicitar Informação)", icon: MessageSquare },
              { href: "/ouvidoria", label: "Ouvidoria", icon: Mail },
              { href: "/carta-servicos", label: "Carta de Serviços", icon: Info },
              { href: "/FAQ", label: "Perguntas Frequentes", icon: HelpCircle },
            ].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex items-center gap-2 hover:text-white hover:pl-1 transition-all">
                  <item.icon size={14} className="text-white/60" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* 4️⃣ PRIVACIDADE */}
        <div>
          <h3 className={colHeadClass}>
            Privacidade e LGPD
          </h3>
          <ul className="space-y-4 text-xs text-gray-200">
            <li>
              <Link href="/lgpd" className="flex items-center gap-2 hover:text-white transition-colors">
                <ShieldCheck size={14} className="text-white/60" />
                Política de Privacidade (LGPD)
              </Link>
            </li>
            <li className="pt-3 space-y-2 border-t border-white/10">
              <div className="flex items-center gap-2">
                <Scale size={14} className="text-white/60" />
                <p className="font-bold text-white text-xs">DPO — Encarregado de Dados:</p>
              </div>
              <p className="text-gray-300 pl-5">Dalva Maria da Silva</p>
              <a
                href="mailto:lgpd@padremarcos.pi.gov.br"
                className="flex items-center gap-2 text-[#FFE066] hover:underline font-medium pl-5"
              >
                <Mail size={13} />
                lgpd@padremarcos.pi.gov.br
              </a>
            </li>
            <li>
              <Link href="/mapa-do-site" className="flex items-center gap-2 hover:text-white transition-colors">
                <FileText size={14} className="text-white/60" />
                Mapa do Site
              </Link>
            </li>

            <li>
              <Link href="/acessibilidade" className="flex items-center gap-2 hover:text-white transition-colors">
                <ShieldCheck size={14} className="text-white/60" />
                Acessibilidade
              </Link>
            </li>
          </ul>

          {/* Radar PNTP */}
          <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-4">
            <a
              href="https://radardatransparencia.atricon.org.br"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Acessar Radar da Transparência Pública"
            >
              <Image
                src="/LOGO RADAR.png"
                alt="Logo do Radar da Transparência Pública"
                width={36}
                height={36}
                className="rounded opacity-75"
              />
            </a>
            <p className="text-[11px] text-gray-400 leading-snug">
              Portal avaliado pelo Radar da<br />Transparência Pública – PNTP.
            </p>
          </div>
        </div>
      </div>

      {/* SUB-FOOTER */}
      <div className="bg-[#122a5a] py-4 border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center text-[10px] text-gray-400 gap-3">
          <p className="uppercase tracking-tight text-center md:text-left">
            Responsável: <span className="text-gray-300">Setor de Transparência Pública</span>
          </p>
          <p className="text-[10px] text-gray-400 text-center">
            Dados disponibilizados conforme Lei de Acesso à Informação (Lei nº 12.527/2011)
          </p>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            <p>Atualização: <strong className="text-gray-200">{dataAtualizacao}</strong></p>
            <p>Fonte: <strong className="text-gray-200">Sistema Contábil Municipal</strong></p>
            <p className="hidden md:block">Frequência: diária</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
