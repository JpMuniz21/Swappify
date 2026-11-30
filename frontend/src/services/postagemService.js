import { requisitar } from './authService';

// GET /postagens é público e paginado (15 por página): { data: [...], meta, links }.
export const listarPostagens = async () => {
  const resposta = await requisitar('/postagens');
  return resposta?.data ?? [];
};

// POST /postagens exige login + CSRF. O backend define autor, data e status.
export const criarPostagem = async ({ titulo, conteudo, url_anexo, anexo }) => {
  let corpo = { titulo, conteudo, url_anexo };

  if (anexo) {
    corpo = new FormData();
    corpo.append("titulo", titulo);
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
