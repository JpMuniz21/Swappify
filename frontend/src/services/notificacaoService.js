import { requisitar } from "./authService";
import { chaveDoDia } from "./agendamentoService";

const CHAVE_LIDAS = "swappify:notificacoes-lidas";

const comoLista = (r) => (Array.isArray(r) ? r : r?.data ?? []);

// "24/11 às 15:00"
function quando(iso) {
  const data = new Date(iso);
  const dia = data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${dia} às ${hora}`;
}

// Um agendamento só gera aviso quando a mudança veio da OUTRA pessoa:
//   pendente  + proposto por ela  -> novo horário (vale para remarcação também)
//   confirmada + proposto por mim -> ela confirmou (só a outra pessoa pode confirmar)
//   cancelada + cancelado por ela -> ela cancelou ou recusou
function notificacaoDeAgendamento(a) {
  const nome = a.parceiro?.nome ?? "A outra pessoa";
  let titulo;
  let descricao;

  if (a.status === "pendente" && !a.criado_por_mim) {
    titulo = "Novo horário proposto";
    descricao = `${nome} quer marcar a troca para ${quando(a.inicio)}. Confirme ou sugira outro horário.`;
  } else if (a.status === "confirmada" && a.criado_por_mim) {
    titulo = "Agendamento confirmado";
    descricao = `${nome} confirmou a troca para ${quando(a.inicio)}.`;
  } else if (a.status === "cancelada" && a.cancelado_por_mim === false) {
    titulo = "Agendamento cancelado";
    descricao = `${nome} cancelou o agendamento de ${quando(a.inicio)}.`;
  } else {
    return null;
  }

  return {
    // o id muda a cada alteração: uma remarcação volta a aparecer como não lida
    id: `agendamento-${a.id}-${a.atualizado_em}`,
    tipo: "agendamento",
    titulo,
    descricao,
    data: a.atualizado_em,
    // abre a agenda já no dia do agendamento (a página lê ?dia=AAAA-MM-DD)
    link: `/agendamentos?dia=${chaveDoDia(new Date(a.inicio))}`,
  };
}

const DIA = 24 * 60 * 60 * 1000;
const PRAZO_AVALIACAO_DIAS = 14;

// "30/11"
const diaMes = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

// Avisos que vêm de Minhas Trocas (GET /me/trocas):
// - encontro concluído esperando a minha avaliação (some quando eu avaliar ou o prazo acabar)
// - alguém se interessou por um serviço meu e ainda não temos match
function notificacoesDeTrocas(trocas) {
  return trocas.flatMap((t) => {
    const nome = t.outro?.name ?? "Alguém";

    if (t.avaliacao?.pendente) {
      const { agendamento_id: agendamentoId, prazo } = t.avaliacao.pendente;
      return [{
        id: `avaliar-${agendamentoId}`,
        tipo: "avaliacao",
        titulo: "Avalie sua troca",
        descricao: `Como foi a troca com ${nome}? Você pode avaliar até ${diaMes(prazo)}.`,
        // a conclusão do encontro foi 14 dias antes do fim do prazo
        data: new Date(new Date(prazo).getTime() - PRAZO_AVALIACAO_DIAS * DIA).toISOString(),
        link: `/minhas-trocas?avaliar=${t.id}`,
      }];
    }

    if (t.status === "aguardando_voce") {
      const servicos = (t.meus_servicos ?? []).map((s) => s.titulo).filter(Boolean).join(", ");
      return [{
        // o id muda se a pessoa favoritar outro serviço meu: volta a aparecer como não lida
        id: `solicitacao-${t.outro?.id}-${t.data_inicio}`,
        tipo: "solicitacao",
        titulo: "Nova solicitação de troca",
        descricao: `${nome} se interessou ${servicos ? `por ${servicos}` : "por um serviço seu"}. Escolha o que quer em troca para aceitar.`,
        data: t.data_inicio,
        link: "/minhas-trocas?filtro=solicitacoes",
      }];
    }

    return [];
  });
}

// Mensagens novas no chat: um aviso por conversa ("Bia te mandou 3 mensagens").
// O id muda a cada mensagem nova, então volta a aparecer como não lido.
function notificacoesDeMensagens(resposta) {
  return (resposta?.conversas ?? []).map((c) => {
    const nome = c.outro?.nome ?? "Alguém";
    return {
      id: `mensagem-${c.id_match}-${c.ultima_em}`,
      tipo: "mensagem",
      titulo: c.quantidade === 1 ? "Nova mensagem" : "Novas mensagens",
      descricao: c.quantidade === 1 ? `${nome} te mandou uma mensagem.` : `${nome} te mandou ${c.quantidade} mensagens.`,
      data: c.ultima_em,
      link: `/chat?match=${c.id_match}`,
    };
  });
}

export async function listarNotificacoes() {
  const [matches, agendamentos, trocas, naoLidas] = await Promise.all([
    requisitar("/matches").then(comoLista),
    // se a agenda ou as trocas falharem, as notificações de match continuam funcionando
    requisitar("/agendamentos").then(comoLista).catch(() => []),
    requisitar("/me/trocas").then(comoLista).catch(() => []),
    requisitar("/me/mensagens/nao-lidas").catch(() => null),
  ]);

  const deMatch = matches.map((m) => ({
    id: `match-${m.id}`,
    tipo: "match",
    titulo: "Novo match!",
    descricao: `Você e ${m.outro?.name ?? "alguém"} se interessaram pelos serviços um do outro` +
      (m.servico_do_outro?.titulo ? ` (${m.servico_do_outro.titulo}).` : "."),
    data: m.data_match,
    link: "/chat",
  }));

  const deAgendamento = agendamentos.map(notificacaoDeAgendamento).filter(Boolean);

  return [...deMatch, ...deAgendamento, ...notificacoesDeTrocas(trocas), ...notificacoesDeMensagens(naoLidas)].sort((a, b) => new Date(b.data) - new Date(a.data));
}

export function lerIdsLidos() {
  try {
    return new Set(JSON.parse(localStorage.getItem(CHAVE_LIDAS) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function salvarIdsLidos(ids) {
  try {
    localStorage.setItem(CHAVE_LIDAS, JSON.stringify([...ids]));
  } catch {
    // sem localStorage (janela privada, por exemplo): as notificações só não ficam salvas como lidas
  }
}
