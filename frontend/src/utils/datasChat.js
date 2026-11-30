// Datas do chat no estilo do WhatsApp.

const inicioDoDia = (data) => new Date(data.getFullYear(), data.getMonth(), data.getDate());
const DIA = 24 * 60 * 60 * 1000;

// quantos dias de calendário entre a data e hoje (0 = hoje, 1 = ontem…)
function diasAtras(iso) {
  return Math.round((inicioDoDia(new Date()) - inicioDoDia(new Date(iso))) / DIA);
}

// "14:32"
export function horaCurta(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Na lista de conversas: "14:32" (hoje), "Ontem", "segunda-feira" (últimos 7 dias), "12/11/2026"
export function rotuloDaLista(iso) {
  if (!iso) return '';
  const dias = diasAtras(iso);
  if (dias <= 0) return horaCurta(iso);
  if (dias === 1) return 'Ontem';
  if (dias < 7) return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long' });
  return new Date(iso).toLocaleDateString('pt-BR');
}

// Separador no meio da conversa: "Hoje", "Ontem", "segunda-feira", "12 de novembro de 2026"
export function rotuloDoDia(iso) {
  const dias = diasAtras(iso);
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  if (dias < 7) return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long' });
  return new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function mesmoDia(a, b) {
  return inicioDoDia(new Date(a)).getTime() === inicioDoDia(new Date(b)).getTime();
}

// Status de atividade (vem do backend em faixas, sem o horário exato)
const ROTULOS_ATIVIDADE = {
  online: 'Online agora',
  hoje: 'Ativo hoje',
  semana: 'Ativo esta semana',
  antigo: 'Ativo há mais de uma semana',
};

export const rotuloAtividade = (atividade) => ROTULOS_ATIVIDADE[atividade] ?? '';
