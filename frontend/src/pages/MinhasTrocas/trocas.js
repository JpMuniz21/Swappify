// Abas de status da tela Minhas Trocas
export const FILTROS_TROCAS = [
  { id: 'todas', label: 'Todas' },
  { id: 'em_andamento', label: 'Em Andamento' },
  { id: 'solicitacoes', label: 'Solicitações' },
  { id: 'concluidas', label: 'Concluídas' },
  { id: 'canceladas', label: 'Canceladas' },
];

const ROTULOS_STATUS = {
  em_andamento: 'Em andamento',
  aguardando_voce: 'Aguardando você',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export const ROTULOS_AGENDAMENTO = {
  pendente: 'Aguardando confirmação',
  confirmada: 'Confirmado',
  concluida: 'Concluído',
  cancelada: 'Cancelado',
};

const formatoData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const formatoDataHora = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatarData = (valor) => (valor ? formatoData.format(new Date(valor)).replace('.', '') : '');
export const formatarDataHora = (valor) => (valor ? formatoDataHora.format(new Date(valor)).replace(/\./g, '') : '');

const titulos = (servicos) => (servicos ?? []).map((s) => s.titulo).filter(Boolean);

function juntar(lista) {
  if (lista.length <= 1) return lista[0] ?? '';
  return `${lista.slice(0, -1).join(', ')} e ${lista[lista.length - 1]}`;
}

// Converte um item de GET /me/trocas para o formato que o TrocaCard e o TrocaModal usam.
export function paraCard(api) {
  const meus = titulos(api.meus_servicos);
  const doOutro = titulos(api.servicos_do_outro);
  const nome = api.outro?.name ?? 'Usuário';
  const solicitacao = api.tipo === 'solicitacao';

  let prazo = '';
  if (api.status === 'em_andamento') {
    const proximo = api.proximo_agendamento;
    prazo = proximo
      ? `Próximo encontro: ${formatarDataHora(proximo.inicio)}${proximo.status === 'pendente' ? ' (a confirmar)' : ''}`
      : 'Nenhum horário marcado';
  } else if (solicitacao) {
    prazo = 'Quer trocar com você';
  }

  return {
    id: api.id,
    tipo: api.tipo,
    matchId: api.match_id,
    status: api.status,
    statusLabel: ROTULOS_STATUS[api.status] ?? api.status,
    dataInicio: solicitacao ? '' : formatarData(api.data_inicio),
    dataSolicitacao: solicitacao ? formatarData(api.data_inicio) : '',
    dataConclusao: api.status === 'concluida' ? formatarData(api.concluida_em) : '',
    prazo,
    voce: { servico: juntar(meus) },
    parceiro: {
      id: api.outro?.id,
      nome,
      avatar: api.outro?.avatar_url || null,
      profissao: api.outro?.profession || '',
      servico: solicitacao ? '' : juntar(doOutro),
      localizacao: api.outro?.cidade || '',
    },
    acordo: solicitacao
      ? `${nome} se interessou por: ${juntar(meus)}. Para aceitar, escolha um serviço de ${nome.split(' ')[0]} que você quer em troca.`
      : `${juntar(meus) || 'Seu serviço'} em troca de ${juntar(doOutro) || 'serviço do parceiro'}`,
    agendamentos: api.agendamentos ?? [],
    // encontro concluído que ainda posso avaliar ({ agendamento_id, prazo }) e se já avaliei algum
    avaliacaoPendente: api.avaliacao?.pendente ?? null,
    avaliacaoEnviada: Boolean(api.avaliacao?.enviada),
    servicosDoOutro: api.servicos_do_outro ?? [],
    dataOrdenacao: api.data_inicio ? new Date(api.data_inicio).getTime() : 0,
  };
}
