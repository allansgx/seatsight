import type { Copy } from './index';

/** Brazilian Portuguese decimals use a comma. */
const dec = (v: number, digits: number) => v.toFixed(digits).replace('.', ',');

/** All interface copy, in Brazilian Portuguese: the same shape as en.ts. */
export const pt: Copy = {
  meta: {
    title: 'Seatsight · Veja sua poltrona de cinema em 3D',
    description: 'Escolha uma poltrona de cinema e veja a vista real dela, em 3D.',
  },
  lang: {
    label: 'Idioma',
    names: { en: 'English', pt: 'Português' },
  },
  brand: 'Seatsight',
  tagline: 'Conheça sua poltrona antes de as luzes se apagarem.',
  demoNotice: 'Demo · sessão, sala e ocupação fictícias',
  sessionLabel: 'Em cartaz · Sala 4 · 21:30',
  screenTitle: (id) => `Poltrona ${id}, bom filme`,

  ticket: {
    admit: 'Ingresso',
    session: 'Sala 4 · 21:30',
    meta: (row, n, aisle) => `Fileira ${row} · Nº ${n}${aisle ? ' · Corredor' : ''}`,
    score: 'Visão',
    outOf: '/100',
    label: (id, score, verdict) => `Seu ingresso: poltrona ${id}, nota de visão ${score} de 100, ${verdict.toLowerCase()}`,
    share: 'Enviar',
    shareLabel: (id) => `Compartilhar um link da poltrona ${id}`,
    copied: 'Copiado',
    copyFailed: 'Não copiou',
    shareText: (id, score) => `A poltrona ${id} tem nota ${score}/100 de visão. Veja em 3D:`,
  },

  panel: {
    label: 'Detalhes da poltrona',
    tabsLabel: 'Seções dos detalhes da poltrona',
    tabs: { pick: 'Escolher', view: 'Visão', exit: 'Saída', sound: 'Som' },
    open: 'Mostrar detalhes da poltrona',
    close: 'Ocultar detalhes da poltrona',
  },

  help: { open: 'Dicas', close: 'Fechar dicas', title: 'Dicas' },

  modes: {
    seat: 'Da poltrona',
    me: 'Me ver',
    room: 'Sala inteira',
  },
  modeGroupLabel: 'Vista da câmera',

  motion: {
    button: 'Movimento',
    label: 'Movimento: olhe em volta movendo o celular',
    hint: 'Mova o celular para olhar em volta',
    denied: 'O acesso ao movimento foi negado. Arraste para olhar em volta.',
    unavailable: 'Nenhum sensor de movimento encontrado. Arraste para olhar em volta.',
  },

  fullscreen: {
    enter: 'Tela cheia',
    enterKey: 'Tela cheia (F11)',
    exit: 'Sair da tela cheia (Esc)',
    rotate: 'Vire o celular de lado para uma vista mais ampla.',
    hideBars: 'As barras do Safari atrapalham? Toque em ≡ ao lado do endereço e depois em Ocultar Barra de Ferramentas.',
    install: 'Ou toque em Compartilhar e depois em Adicionar à Tela de Início, para ter um app sem barras.',
  },

  overlay: {
    seat: (id) => `Na poltrona ${id}`,
    seatHint: 'Arraste para olhar em volta · role para dar zoom',
    seatHintTouch: 'Arraste para olhar · pince para dar zoom',
    me: (id) => `Esse é você na ${id}`,
    meHint: 'Arraste para girar · role para dar zoom',
    room: 'Sala inteira',
    roomHint: 'Arraste para girar · clique numa poltrona livre',
    noSeat: 'Escolha uma poltrona',
  },

  map: {
    screen: 'Tela',
    tooClose: 'acima: muito perto da tela',
    freeCount: (free, total) => `${free} poltronas livres de ${total}`,
    legendFree: 'Livre',
    legendTaken: 'Ocupada',
    legendPwd: 'Acessível',
    legendYou: 'Sua poltrona',
    seatLabel: (id, state, details) => `Poltrona ${id}, ${state}${details ? `, ${details}` : ''}`,
    stateFree: 'livre',
    stateTaken: 'ocupada',
    statePwd: 'livre, acessível para cadeira de rodas',
    stateSelected: 'sua poltrona',
    viewDetail: (score, label) => `nota de visão ${score}, ${label.toLowerCase()}`,
    aisle: 'poltrona de corredor',
    rowHeader: (row) => `Fileira ${row}`,
    gridLabel: 'Mapa de poltronas',
    help: 'As setas movem entre as poltronas. Home e End vão para as pontas da fileira, Page Up e Page Down para a primeira e a última fileira. Enter ou Espaço escolhe a poltrona.',
    keys: 'Setas movem · Enter escolhe · Home / End: pontas da fileira',
  },

  group: {
    title: 'Quantos vocês são?',
    sizeLabel: 'Tamanho do grupo',
    size: (n) => (n === 1 ? 'Só eu' : String(n)),
    sizeName: (n) => (n === 1 ? 'Só eu' : `${n} pessoas`),
    bestFor: (n) => `Melhores lugares juntos para ${n}`,
    range: (from, to) => `${from}–${to}`,
    view: (score) => `Visão ${Math.round(score)}`,
    worst: (score) => `pior lugar ${Math.round(score)}`,
    standUp: (n) => (n === 0 ? 'ninguém precisa levantar' : `${n} ${n === 1 ? 'pessoa levanta' : 'pessoas levantam'}`),
    subtitles: (share) => (share < 0.02 ? 'legendas livres' : `${Math.round(share * 100)}% das legendas em risco`),
    yours: 'Seu grupo',
    planLabel: (rank, seats, details, yours) => `Sugestão ${rank}: ${seats}, ${details}${yours ? ', seu grupo' : ''}`,
    none: (n) => `Não há ${n} poltronas livres juntas agora. Tente com menos pessoas ou numa sessão mais vazia.`,
    miss: (seat, n) => `Não há poltronas livres suficientes ao lado da ${seat} para ${n} pessoas.`,
    you: 'Você está em',
    youHint: 'Escolha uma poltrona do seu grupo para ver a vista de lá.',
    hint: 'Ou clique em qualquer poltrona livre: o grupo senta em volta dela.',
    stateGroup: 'seu grupo',
    legend: 'Seu grupo',
  },

  heat: {
    groupLabel: 'Colorir poltronas por',
    layers: { status: 'Situação', view: 'Visão', tall: 'Pessoa alta', sound: 'Som' },
    explain: {
      view: 'A nota de visão de cada poltrona, da altura dos seus olhos.',
      tall: (cm) => `Quanto das legendas alguém de ${cm} cm sentado na frente esconderia.`,
      sound: 'Se as caixas de som chegam por igual a cada poltrona, e se o surround envolve você.',
    },
    worse: 'Pior',
    better: 'Melhor',
    ends: {
      view: ['40', '100'],
      tall: ['25%+', '0%'],
      sound: ['desigual', 'uniforme'],
    },
    taken: 'Ocupada',
    detail: {
      view: (v) => `nota de visão ${Math.round(v)}`,
      tall: (v) => `${Math.round(v * 100)}% das legendas escondidas por uma pessoa alta`,
      sound: (v) => `nota de som ${Math.round(v * 100)}`,
    },
  },

  info: {
    row: 'Fileira',
    seat: 'Poltrona',
    distance: 'Distância até a tela',
    fov: 'Tela no seu campo de visão',
    meters: (m) => `${dec(m, 1)} m`,
    degrees: (d) => `${Math.round(d)}°`,
    clearance: 'Folga sobre a fileira da frente',
    clearanceHelp: {
      front: 'Ninguém senta na sua frente.',
      clear: 'As cabeças da frente ficam abaixo da imagem, legendas incluídas.',
      touching: 'A cabeça da frente pode encostar na parte de baixo da imagem, onde ficam as legendas.',
      covering: 'A cabeça da frente cobre parte das legendas.',
    },
    clearanceFront: 'Primeira fileira',
    cm: (m) => `${Math.round(m * 100)} cm`,
  },

  quality: {
    title: 'Nota de visão',
    outOf: '/100',
    labels: { great: 'O lugar ideal', good: 'Boa escolha', offCenter: 'Ângulo lateral', tooClose: 'Torcicolo garantido' },
    parts: { size: 'Tamanho da tela', centring: 'Centralização', neck: 'Conforto do pescoço' },
    partsHelp: {
      size: (fov) => `${Math.round(fov)}° de largura · ideal 45–60°`,
      centring: (off) => `${Math.round(Math.abs(off))}° fora da linha central`,
      neck: (pitch) => (pitch >= 0 ? `Olhando ${Math.round(pitch)}° para cima` : `Olhando ${Math.round(-pitch)}° para baixo`),
    },
    why: {
      tooClose: (fov, pitch) =>
        `A tela ocupa ${Math.round(fov)}° e você olha ${Math.round(pitch)}° para cima até o centro dela: imersivo, mas cansativo ao longo de um filme inteiro.`,
      alsoSide: (off) => ` Estar ${Math.round(Math.abs(off))}° para o lado também não ajuda.`,
      offCenter: (off) =>
        `Você assiste ${Math.round(Math.abs(off))}° de lado, então a imagem parece um pouco torta e você fica virado para ela.`,
      great: (fov) =>
        `Centralizada e confortável para o pescoço, com a tela ocupando ${Math.round(fov)}° da sua visão. Uma das melhores poltronas da sala.`,
      good: {
        size: (fov) =>
          fov < 44
            ? `Confortável, mas daqui a tela parece menor (${Math.round(fov)}° de largura).`
            : `Confortável, embora daqui a tela fique grande (${Math.round(fov)}° de largura).`,
        centring: (off) => `Uma boa poltrona, só ${Math.round(Math.abs(off))}° fora da linha central.`,
        neck: (pitch) => `Uma boa poltrona; você vai olhar um pouco para cima (${Math.round(pitch)}°).`,
      },
    },
  },

  tall: {
    cardTitle: 'Teste de altura',
    you: 'Sua altura',
    eyes: (m) => `Sentado, seus olhos ficam a ${dec(m, 2)} m do chão.`,
    nowFront: (cm, pct) =>
      pct === '0%'
        ? `A pessoa na sua frente agora (cerca de ${cm} cm) não esconde nada.`
        : `A pessoa na sua frente agora (cerca de ${cm} cm) esconde ${pct} da tela.`,
    frontEmpty: 'A poltrona da sua frente está vazia agora.',
    title: 'Pessoa alta na frente?',
    toggle: 'Colocar alguém alto na minha frente',
    height: 'Altura dela',
    cm: (v) => `${v} cm`,
    blocks: 'da tela escondida',
    subtitles: (pct) => `${pct}% da área das legendas (parte de baixo da tela)`,
    average: (pct) => `Um adulto médio de 175 cm nessa poltrona: ${pct}%`,
    flat: (pct) => `A mesma pessoa numa sala sem arquibancada: ${pct}%`,
    nothing: 'A cabeça dela fica abaixo da sua linha de visão. A arquibancada faz o seu trabalho.',
    noFront: 'Ninguém pode sentar na sua frente aqui: primeira fileira ou atrás de um corredor.',
    pct: (v) => `${v < 1 && v > 0 ? '<1' : Math.round(v)}%`,
  },

  logistics: {
    title: 'Entrar e sair',
    aisleSeat: 'Corredor',
    midRow: 'Meio da fileira',
    standUp: 'pessoas levantam para você',
    standUpNone: 'ninguém levanta',
    toExit: 'até a saída',
    walk: (s, steps) => `~${s} s a pé · ${steps === 0 ? 'sem degraus' : steps === 1 ? '1 degrau' : `${steps} degraus`}`,
    toRestroom: 'até os banheiros',
    metres: (m) => `${Math.round(m)} m`,
    aisleNames: { left: 'corredor da esquerda', centre: 'corredor central', right: 'corredor da direita' },
    exitName: (front, left) => `${front ? 'da frente' : 'do fundo'}, à ${left ? 'esquerda' : 'direita'}`,
    route: (aisle, exit, standUp, empty) => {
      const lead =
        standUp === 0
          ? empty === 0
            ? `Vá direto para o ${aisle}`
            : `Passe por ${empty} poltrona${empty === 1 ? '' : 's'} vazia${empty === 1 ? '' : 's'} até o ${aisle}`
          : `Peça licença a ${standUp} ${standUp === 1 ? 'pessoa' : 'pessoas'} até o ${aisle}`;
      return `${lead} e saia pela porta ${exit}.`;
    },
    showPath: 'Iluminar a saída',
    showPathHint: 'Luzes no chão da sua poltrona até a porta',
  },

  crowd: {
    title: 'Quão cheia está a sessão?',
    label: 'Ocupação da sala',
    taken: (n, total) => `${n} de ${total} poltronas ocupadas`,
    ticks: ['Vazia', 'Meia sala', 'Esgotada'],
    hint: 'Arraste para ver o público chegar. Sua poltrona continua sua.',
  },

  signs: { exit: 'SAÍDA', exitWc: 'SAÍDA · WC', wc: 'WC' },

  sound: {
    title: 'O som desta poltrona',
    headphones: 'Melhor com fones de ouvido',
    listen: 'Ouvir daqui',
    stop: 'Parar o som',
    check: 'Testar caixas',
    checkStop: 'Parar teste',
    speakerNames: { L: 'Esquerda', C: 'Central', R: 'Direita', SL: 'Surround esquerda', SR: 'Surround direita' },
    nowPlaying: (name) => `Tocando agora na caixa ${name.toLowerCase()}`,
    balanceLabel: 'Equilíbrio esquerda–direita',
    balanceL: 'E',
    balanceR: 'D',
    balance: {
      balanced: 'As caixas da esquerda e da direita chegam até você por igual.',
      left: 'As caixas da esquerda estão mais perto, então a mixagem pende para a esquerda.',
      right: 'As caixas da direita estão mais perto, então a mixagem pende para a direita.',
    },
    envelopment: {
      front: 'Quase todo o som vem da tela; as caixas surround ficam bem atrás de você.',
      immersive: 'Você está dentro do campo surround, então o som envolve você.',
      back: 'As caixas surround estão perto, então os efeitos atrás de você vão se destacar.',
    },
    headTracking: 'Na vista "Da poltrona", o som acompanha sua cabeça quando você olha em volta.',
    planLabel: (id) => `Planta da sala: as cinco caixas de som em volta da poltrona ${id}`,
    unsupported: 'Seu navegador não suporta Web Audio, então o som não está disponível.',
  },

  skipToMap: 'Pular para o mapa de poltronas',

  tips: [
    'Arraste para olhar em volta (ou use as setas do teclado).',
    'Roda do mouse: dê zoom na tela quando estiver sentado.',
    'F11: o cinema em tela cheia (Esc para sair).',
    'Escolha uma poltrona no mapa ou clique numa delas na sala.',
    'Teclado: vá com Tab até o mapa de poltronas e use as setas e Enter.',
    'No celular, toque em Movimento na vista "Da poltrona" e mova o aparelho para olhar em volta.',
  ],

  loading: 'Preparando a sala…',
  webglError: 'Seu navegador não conseguiu iniciar os gráficos 3D. O mapa de poltronas continua funcionando.',
};
