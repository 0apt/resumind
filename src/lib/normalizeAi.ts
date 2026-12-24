// Converte a resposta da IA para o formato que as telas, o PDF e o Word esperam.
// A IA pode variar o formato, entao tudo passa por aqui antes de ser usado ou salvo.

const texto = (v: any): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(texto).filter(Boolean).join(", ");
  if (typeof v === "object") return texto(v.name || v.skill || v.title || v.text || "");
  return "";
};

const lista = (v: any): any[] => (Array.isArray(v) ? v : v ? [v] : []);

const idioma = (l: any): string => {
  if (l && typeof l === "object") {
    return [texto(l.language || l.name), texto(l.level)].filter(Boolean).join(": ");
  }
  return texto(l);
};

const NOMES_GRUPOS: Record<string, string> = {
  technical: "Hard Skills",
  hard: "Hard Skills",
  soft: "Soft Skills",
};

const habilidades = (skills: any): string[] => {
  if (skills && typeof skills === "object" && !Array.isArray(skills)) {
    return Object.entries(skills)
      .filter(([grupo]) => grupo !== "languages")
      .map(([grupo, itens]) => {
        const valores = lista(itens).map(texto).filter(Boolean).join(", ");
        return valores ? `${NOMES_GRUPOS[grupo] || grupo}: ${valores}` : "";
      })
      .filter(Boolean);
  }
  return lista(skills).map(texto).filter(Boolean);
};

export function normalizeStructuredData(dados: any): any {
  if (!dados || typeof dados !== "object") return dados;
  const pessoal = dados.personalInfo || {};
  const { portfolio, ...restoPessoal } = pessoal;
  const idiomas = lista(dados.languages).length
    ? dados.languages
    : dados.skills && !Array.isArray(dados.skills)
      ? dados.skills.languages
      : [];

  return {
    ...dados,
    personalInfo: { ...restoPessoal, website: texto(pessoal.website) || texto(portfolio) },
    summary: texto(dados.summary),
    experience: lista(dados.experience).map((e: any) => ({
      ...e,
      description: Array.isArray(e?.description)
        ? e.description.map(texto).filter(Boolean).join("\n")
        : texto(e?.description) || lista(e?.achievements).map(texto).filter(Boolean).join("\n"),
    })),
    projects: lista(dados.projects).map((p: any) => ({
      ...p,
      technologies: texto(p?.technologies),
      description: Array.isArray(p?.description)
        ? p.description.map(texto).filter(Boolean).join("\n")
        : texto(p?.description),
    })),
    education: lista(dados.education).map((e: any) => ({
      ...e,
      graduationDate: texto(e?.graduationDate) || texto(e?.endDate),
    })),
    skills: habilidades(dados.skills),
    certifications: lista(dados.certifications).map((c: any) =>
      c && typeof c === "object" ? { ...c, institution: texto(c.institution) || texto(c.issuer) } : texto(c),
    ),
    languages: lista(idiomas).map(idioma).filter(Boolean),
  };
}

export function normalizeGrammarResult(res: any): any {
  const r = res && typeof res === "object" ? res : {};
  const erros = lista(r.grammarErrors).length ? r.grammarErrors : r.grammarIssues;
  const feedback = lista(r.atsAnalysis?.feedback);
  const errosTexto = lista(erros)
    .map((e: any) => {
      if (typeof e === "string") return e;
      const original = texto(e?.original || e?.trecho);
      const sugestao = texto(e?.suggestion || e?.correcao);
      const motivo = texto(e?.explanation || e?.motivo);
      return [original && `"${original}"`, sugestao && `Sugestão: "${sugestao}"`, motivo].filter(Boolean).join(". ");
    })
    .filter(Boolean);
  const melhorias = lista(r.atsImprovements)
    .map((m: any) => ({
      label: texto(m?.title) || "Sugestão",
      category: "Sugestões",
      type: "info",
      severity: "low",
      message: texto(m?.description),
      source: "ai",
    }))
    .filter((m: any) => m.message);

  // Entram na lista de avisos, que e o que o editor e a revisao mostram
  const portugues = errosTexto.map((message: string) => ({
    label: "Português",
    category: "Atenções",
    type: "warning",
    severity: "medium",
    message: `Português: ${message}`,
    source: "ai",
  }));

  return {
    ...r,
    grammarErrors: errosTexto,
    missingInfo: lista(r.missingInfo)
      .map((i: any) => (typeof i === "string" ? i : texto(i?.recommendation || i?.message)))
      .filter(Boolean),
    atsAnalysis: { ...(r.atsAnalysis || {}), feedback: [...feedback, ...portugues, ...melhorias] },
  };
}
