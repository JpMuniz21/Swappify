// Formato das publicações usado pelo card (FeedPost) no Feed e no perfil ("Ver postagens").

export function tempoRelativo(data) {
  if (!data) return '';
  const minutos = Math.floor((Date.now() - new Date(data).getTime()) / 60000);
  if (minutos < 1) return 'Agora';
  if (minutos < 60) return `Há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Há ${horas}h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `Há ${dias}d`;
  return new Date(data).toLocaleDateString('pt-BR');
}

// Converte a postagem da API (PostagemResource) para o formato usado pelo card.
// A categoria escolhida no composer fica na coluna "categoria".
export function paraPost(api) {
  return {
    id: api.id,
    usuarioId: api.usuario?.id ?? api.usuario_id,
    nome: api.usuario?.name ?? 'Usuário',
    profissao: api.usuario?.profession ?? '',
    avatar: api.usuario?.avatar_url ?? null,
    horario: tempoRelativo(api.data_publicacao),
    texto: api.conteudo,
    imagem: api.url_anexo || null,
    servico: api.categoria ?? '',
    cidade: api.usuario?.cidade ?? '',
    curtidas: api.curtidas_count ?? 0,
    comentarios: api.comentarios_count ?? 0,
  };
}
