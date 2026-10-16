// All user-visible strings (pt-BR). Code identifiers stay in English.
export const t = {
  app: {
    name: "Canto",
    description: "Agenda, cronograma e escalas da Comunidade Epopeia",
  },
  nav: {
    label: "Navegação principal",
    calendar: "Calendário",
    celebrations: "Celebrações",
    mySchedules: "Minhas escalas",
    announcements: "Avisos",
  },
  home: {
    title: "Bem-vindo ao Canto",
    intro:
      "Aqui você vai encontrar o calendário da comunidade, o cronograma das celebrações e as suas escalas.",
    comingSoon: "Em construção.",
  },
  common: {
    loading: "Carregando…",
    loadError: "Não foi possível carregar esta página.",
    loadErrorHint: "Confira sua conexão e tente de novo.",
    retry: "Tentar de novo",
    opensInNewTab: "(abre em nova aba)",
  },
  calendar: {
    title: "Calendário",
    filterLabel: "Quais eventos mostrar",
    all: "Todos",
    mine: "Só os meus",
    empty: "Nada marcado nas próximas semanas.",
    emptyMine: "Você não tem escalas nas próximas semanas.",
    hiddenDeclined: (count: number) =>
      count === 1
        ? "1 evento que você recusou não aparece aqui."
        : `${count} eventos que você recusou não aparecem aqui.`,
    showAll: "Ver todos",
  },
  celebrations: {
    title: "Celebrações",
    empty: "Nenhuma celebração marcada nas próximas semanas.",
    detailTitle: "Celebração",
    print: "Baixar cronograma",
    notFoundTitle: "Celebração não encontrada",
    notFound: "Ela pode ter sido removida ou não estar disponível para você.",
    seeAll: "Ver celebrações",
  },
  program: {
    title: "Cronograma",
    now: "Agora",
    next: "A seguir",
    until: (time: string) => `até ${time}`,
    empty: "O cronograma ainda não está disponível.",
  },
  team: {
    title: "Equipe escalada",
    empty: "Ninguém escalado ainda.",
  },
  songs: {
    title: "Músicas do dia",
    key: "Tom",
    empty: "Nenhuma música definida ainda.",
  },
  myAssignment: {
    title: "Você está escalado",
    guidelines: (ministry: string) => `Orientações · ${ministry}`,
    confirm: "Confirmar",
    decline: "Recusar",
    confirming: "Confirmando…",
    declining: "Recusando…",
    answerError: "Não foi possível salvar sua resposta. Tente de novo.",
    answerClosed: "Esta celebração não recebe mais respostas.",
  },
  visibility: {
    public: "Público",
    members: "Membros",
    team: "Equipe",
  },
  event: {
    saturday: "Sábado",
    cancelled: "Cancelado",
    you: "Você",
  },
  assignmentStatus: {
    pending: "Pendente",
    confirmed: "Confirmado",
    declined: "Recusado",
  },
  auth: {
    title: "Entrar",
    intro: "Use o email cadastrado na comunidade. Enviamos um link de acesso, sem senha.",
    emailLabel: "Email",
    emailPlaceholder: "seu@email.com",
    sendLink: "Enviar link de acesso",
    sending: "Enviando…",
    linkSent:
      "Se este email estiver cadastrado, o link chega em instantes. Abra o link neste mesmo aparelho e navegador.",
    linkNotArrived: "Não chegou? Confira o email digitado ou fale com a liderança.",
    linkExpired: "Este link expirou ou já foi usado. Peça um novo abaixo.",
    invalidEmail: "Digite um email válido.",
    tooManyAttempts: "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.",
    genericError: "Não foi possível entrar agora. Tente de novo em instantes.",
    passwordToggle: "Entrar com senha (desenvolvimento)",
    passwordLabel: "Senha",
    signIn: "Entrar",
    signingIn: "Entrando…",
    wrongPassword: "Email ou senha incorretos.",
    signOut: "Sair",
    noAccessTitle: "Acesso pendente",
    noAccess: "Seu acesso ainda não foi liberado. Fale com a liderança.",
    signedInAs: "Você entrou como",
  },
} as const;
