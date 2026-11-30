import { requisitar } from './authService';

// GET /postagens é público e paginado (15 por página): { data: [...], meta, links }.
// Filtros opcionais, feitos no servidor: categoria, cidade (do autor), atendimento (Presencial/Online),
// busca e usuario (publicações de uma pessoa, no perfil).
export const listarPostagens = async ({ pagina = 1, categoria, cidade, atendimento, busca, usuario } = {}) => {
  const params = new URLSearchParams({ page: String(pagina) });
  if (categoria) params.set('categoria', categoria);
  if (cidade) params.set('cidade', cidade);
  if (atendimento) params.set('atendimento', atendimento);
  if (busca) params.set('busca', busca);
  if (usuario) params.set('usuario', usuario);

  const resposta = await requisitar(`/postagens?${params}`);
  const meta = resposta?.meta;
  return {
    postagens: resposta?.data ?? [],
    temMais: Boolean(meta && meta.current_page < meta.last_page),
    total: meta?.total ?? 0,
  };
};

// Cidades dos autores com publicação no ar (opções do filtro de localização).
export const listarCidades = async () => {
  const resposta = await requisitar('/postagens/cidades');
  return resposta?.data ?? [];
};

// POST /postagens exige login + CSRF. O backend define autor, data e status.
// categoria: uma do catálogo de serviços (ou vazio, sem categoria)
export const criarPostagem = async ({ titulo, categoria, conteudo, url_anexo, anexo }) => {
  let corpo = { titulo, categoria: categoria || null, conteudo, url_anexo };

  if (anexo) {
    corpo = new FormData();
    corpo.append("titulo", titulo);
    if (categoria) corpo.append("categoria", categoria);
    corpo.append("conteudo", conteudo);
    corpo.append("anexo", anexo);
  }

  const resposta = await requisitar("/postagens", "POST", corpo);
  return resposta?.data;
};

// DELETE /postagens/{id}: só o autor pode apagar (o backend responde 403 para os outros).
export const excluirPostagem = (id) => requisitar(`/postagens/${id}`, "DELETE");

// Curtidas: ids das postagens que eu curti + curtir/descurtir (devolve o total atualizado).
export const listarMinhasCurtidas = async () => (await requisitar("/me/curtidas"))?.data ?? [];
export const curtirPostagem = async (id) => (await requisitar(`/postagens/${id}/curtida`, "POST"))?.data;
export const descurtirPostagem = async (id) => (await requisitar(`/postagens/${id}/curtida`, "DELETE"))?.data;

// Comentários: lista (mais antigos primeiro), cria e apaga. criar/apagar devolvem o total em meta.
export const listarComentarios = async (id) => (await requisitar(`/postagens/${id}/comentarios`))?.data ?? [];
export const comentarPostagem = (id, conteudo) => requisitar(`/postagens/${id}/comentarios`, "POST", { conteudo });
export const excluirComentario = (id) => requisitar(`/comentarios/${id}`, "DELETE");

// Quem curtiu uma postagem (mais recentes primeiro), 20 por página.
// { data: [{ id, name, profession, avatar_url, curtiu_em }], meta: { total, pagina, tem_mais } }
export const listarQuemCurtiu = (id, pagina = 1) => requisitar(`/postagens/${id}/curtidas?page=${pagina}`);
