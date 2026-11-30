import { requisitar } from "./authService";

const comoLista = (r) => (Array.isArray(r) ? r : r?.data ?? []);

export const listarConversas = async () => comoLista(await requisitar("/conversas"));

export const listarMensagens = async (idMatch) =>
  comoLista(await requisitar(`/conversas/${idMatch}/mensagens`));

// texto, foto (botão "+") ou os dois; com foto vai como multipart
export const enviarMensagem = async (idMatch, conteudo, anexo = null) => {
  let corpo = { conteudo };
  if (anexo) {
    corpo = new FormData();
    if (conteudo) corpo.append("conteudo", conteudo);
    corpo.append("anexo", anexo);
  }
  const r = await requisitar(`/conversas/${idMatch}/mensagens`, "POST", corpo);
  return r?.data ?? r;
};
// Mensagens não lidas: { total, conversas: [{ id_match, quantidade, ultima_em, outro: { id, nome } }] }
export const listarNaoLidas = () => requisitar("/me/mensagens/nao-lidas");

// Apagar uma mensagem minha: ela fica como "Mensagem apagada" para os dois.
export const apagarMensagem = (idMatch, idMensagem) =>
  requisitar(`/conversas/${idMatch}/mensagens/${idMensagem}`, "DELETE");

export const denunciarUsuario = (idMatch, dados) =>
  requisitar(`/conversas/${idMatch}/denuncias`, "POST", dados);

export const bloquearUsuario = (idMatch) =>
  requisitar(`/conversas/${idMatch}/bloqueio`, "POST");
