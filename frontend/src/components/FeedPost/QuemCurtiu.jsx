import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../Modal/Modal';
import Esqueleto from '../Esqueleto/Esqueleto';
import { listarQuemCurtiu } from '../../services/postagemService';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import './QuemCurtiu.css';

// Janela com quem curtiu uma publicação minha (só o autor vê): foto, nome e profissão,
// cada pessoa com link para o perfil. Carrega 20 por vez.
export default function QuemCurtiu({ postagemId, meuId, onClose, onSessaoExpirada }) {
  const [estado, setEstado] = useState({ carregando: true, erro: false, pessoas: [], pagina: 1, temMais: false });
  const [carregandoMais, setCarregandoMais] = useState(false);

  useEffect(() => {
    let ativo = true;
    listarQuemCurtiu(postagemId)
      .then((resposta) => {
        if (!ativo) return;
        setEstado({
          carregando: false,
          erro: false,
          pessoas: resposta?.data ?? [],
          pagina: 1,
          temMais: Boolean(resposta?.meta?.tem_mais),
        });
      })
      .catch((erro) => {
        if (!ativo) return;
        if (erro.status === 401 || erro.status === 419) {
          onSessaoExpirada?.();
          return;
        }
        setEstado((atual) => ({ ...atual, carregando: false, erro: true }));
      });
    return () => { ativo = false; };
    // onSessaoExpirada fica de fora: o Feed cria uma função nova a cada renderização,
    // e isso faria a lista recarregar sem necessidade
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postagemId]);

  async function verMais() {
    setCarregandoMais(true);
    try {
      const resposta = await listarQuemCurtiu(postagemId, estado.pagina + 1);
      setEstado((atual) => {
        const ids = new Set(atual.pessoas.map((p) => p.id));
        return {
          ...atual,
          pessoas: [...atual.pessoas, ...(resposta?.data ?? []).filter((p) => !ids.has(p.id))],
          pagina: atual.pagina + 1,
          temMais: Boolean(resposta?.meta?.tem_mais),
        };
      });
    } catch {
      setEstado((atual) => ({ ...atual, temMais: false }));
    } finally {
      setCarregandoMais(false);
    }
  }

  const { carregando, erro, pessoas, temMais } = estado;

  return (
    <Modal isOpen onClose={onClose} title="Curtidas" className="quem-curtiu-modal">
      {carregando && <Esqueleto variante="linha" quantidade={3} rotulo="Carregando quem curtiu" />}
      {!carregando && erro && <p className="quem-curtiu-vazio" role="alert">Não foi possível carregar as curtidas.</p>}
      {!carregando && !erro && pessoas.length === 0 && <p className="quem-curtiu-vazio">Ninguém curtiu ainda.</p>}

      {!carregando && pessoas.length > 0 && (
        <ul className="quem-curtiu-lista">
          {pessoas.map((pessoa) => (
            <li key={pessoa.id}>
              <Link to={pessoa.id === meuId ? '/perfil' : `/perfil/${pessoa.id}`} className="quem-curtiu-pessoa" onClick={onClose}>
                <img src={pessoa.avatar_url || avatarPadrao} alt="" />
                <span>
                  <strong>{pessoa.id === meuId ? `${pessoa.name} (você)` : pessoa.name}</strong>
                  {pessoa.profession && <small>{pessoa.profession}</small>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {temMais && (
        <button type="button" className="quem-curtiu-mais" onClick={verMais} disabled={carregandoMais}>
          {carregandoMais ? 'Carregando…' : 'Ver mais'}
        </button>
      )}
    </Modal>
  );
}
