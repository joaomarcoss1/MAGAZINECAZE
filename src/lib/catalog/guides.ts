const items = {
  "como-estudar-para-o-enem": {
    category: "enem-vestibulares",
    categoryName: "ENEM e Vestibulares",
    title: "Como montar um plano de estudo para o ENEM",
    description: "Use provas anteriores para identificar prioridades, treinar no tempo disponível e revisar a redação.",
    sections: [
      { heading: "Comece por um diagnóstico", paragraphs: [
        "Escolha uma prova anterior e resolva um bloco de questões sem consultar as respostas. Faça a correção com o gabarito do Inep. Anote o assunto, o tempo e a causa do erro. Uma questão errada por leitura apressada pede um treino diferente de uma questão errada por falta de conteúdo.",
      ] },
      { heading: "Dê uma função a cada sessão", paragraphs: [
        "Separe a semana em blocos de teoria, exercícios e revisão. Nos dias mais curtos, corrija um bloco de questões ou refaça os exercícios anotados. Reserve as sessões mais longas para simulados e para uma redação completa.",
        "No fim da semana, confira quais temas geraram erros repetidos. Coloque esses temas primeiro na próxima semana e mantenha algum tempo para as áreas em que você já apresenta bom desempenho.",
      ] },
      { heading: "Reescreva depois da revisão", paragraphs: [
        "Ao revisar a redação, destaque a tese, o papel de cada parágrafo e a conclusão. Escolha um problema por revisão. Reescrever um trecho com uma justificativa mais clara costuma ser mais útil do que trocar todas as palavras de uma vez.",
      ] },
    ],
    source: { name: "Provas e gabaritos do Inep", href: "https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos" },
  },
  "como-comecar-nos-concursos-do-nordeste": {
    category: "concursos",
    categoryName: "Concursos públicos",
    title: "Como se preparar para concursos no Nordeste",
    description: "Compare editais por cargo, local de trabalho, disciplinas e etapas antes de escolher o material de estudo.",
    sections: [
      { heading: "Escolha um grupo de cargos", paragraphs: [
        "Comece pela escolaridade, pelo local de trabalho e por quanto tempo você poderá dedicar à preparação. Compare cargos semelhantes e marque as disciplinas que aparecem em vários editais. Esse núcleo é um bom ponto de partida enquanto você acompanha novas publicações.",
      ] },
      { heading: "Transforme o edital em uma lista de trabalho", paragraphs: [
        "Monte uma tabela com disciplina, conteúdo, peso, tipo de prova e data da etapa. Acompanhe o portal do órgão e a página da banca para ver editais e retificações. Confira o município de prova e os prazos de confirmação, inclusive para etapas posteriores.",
      ] },
      { heading: "Treine com o formato da banca", paragraphs: [
        "Use provas anteriores do mesmo nível e, quando possível, da mesma banca. Separe os erros por assunto e refaça as questões depois de alguns dias. Se o edital prevê etapa discursiva ou prova prática, reserve sessões para esse formato desde o início.",
      ] },
    ],
    source: { name: "Portal oficial do Concurso Público Nacional Unificado", href: "https://www.gov.br/gestao/pt-br/concursonacional/" },
  },
};

export type GuideSlug = keyof typeof items;
export const guideEntries = Object.entries(items).map(([slug, guide]) => ({ ...guide, slug }));

export function getGuide(slug: string) {
  return Object.hasOwn(items, slug) ? items[slug as GuideSlug] : null;
}

export const categoryEditorial: Record<string, { title: string; text: string }> = {
  "enem-vestibulares": {
    title: "Escolha o material conforme a sua rotina",
    text: "Para começar do básico, compare os assuntos cobertos e a quantidade de exercícios. Se você já domina a teoria, procure simulados e uma forma de revisar os erros. Confira também se há treino específico de redação.",
  },
  concursos: {
    title: "Compare o curso com o edital",
    text: "Verifique os cargos e as bancas que o material atende. Confira o conteúdo programático antes de comprar. Disciplinas comuns ajudam na preparação inicial, e matérias específicas devem acompanhar o edital do cargo escolhido.",
  },
  profissionalizantes: {
    title: "Planeje a prática antes de escolher o curso",
    text: "Compare o nível inicial, os equipamentos necessários e a carga de estudo. Veja na página do curso quais atividades você poderá praticar e como funciona a emissão de certificado, quando houver.",
  },
  ebooks: {
    title: "Confira o formato e o conteúdo do e-book",
    text: "Consulte o assunto e o formato do arquivo na página do e-book. Para materiais com exercícios, confira se será mais cômodo acompanhar no celular, em um computador ou com páginas impressas.",
  },
  sistemas: {
    title: "Verifique a compatibilidade com seu equipamento",
    text: "Confira sistema operacional, requisitos de instalação e condições da licença no produto. Se pretende usar o sistema em mais de um dispositivo, verifique quantas ativações estão incluídas antes da compra.",
  },
  achadinhos: {
    title: "Confira as medidas e a entrega",
    text: "Use a ficha técnica e as imagens para conferir medidas, compatibilidade e itens inclusos. Se o produto tiver variações, selecione a opção desejada antes de calcular o frete.",
  },
};
