import { requisitar } from './authService';

// Avaliar um encontro concluído. nota: 1 a 5; comentário obrigatório para notas 1 e 2.
// Resposta: { data: { id, nota, comentario, visivel } } — "visivel" é false enquanto
// a outra pessoa não avaliar (avaliação às cegas, até 14 dias).
export const avaliarEncontro = (agendamentoId, { nota, comentario }) =>
  requisitar(`/agendamentos/${agendamentoId}/avaliacao`, 'POST', { nota, comentario: comentario || null });

// Avaliações que uma pessoa recebeu (só as já visíveis), 10 por página.
// { data: [...], meta: { resumo: { media, total, por_nota }, pagina, tem_mais } }
export const listarAvaliacoes = (usuarioId, pagina = 1) =>
  requisitar(`/usuarios/${usuarioId}/avaliacoes?page=${pagina}`);
