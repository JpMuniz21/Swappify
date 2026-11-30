import { useEffect, useState } from 'react';
import { ROTULOS_AGENDAMENTO, formatarDataHora } from '../trocas';
import './TrocaModal.css';

// tipo:
// - 'detalhes' / 'historico': o acordo e os encontros (agendamentos) da troca
// - 'aceitar': escolher um serviço da pessoa para aceitar a solicitação
export default function TrocaModal({ tipo, troca, onClose, onConfirmarAceite, aceitando = false }) {
  const servicos = troca?.servicosDoOutro ?? [];
  const [escolhido, setEscolhido] = useState(servicos.length === 1 ? servicos[0].id : null);

  useEffect(() => {
    function aoTeclar(e) {
      if (e.key === 'Escape' && !aceitando) onClose();
    }
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [onClose, aceitando]);

  if (!troca) return null;

  const { parceiro, voce, acordo, statusLabel, dataInicio, dataConclusao, agendamentos = [] } = troca;
  const primeiroNome = parceiro?.nome?.split(' ')[0] ?? '';

  const titulo = {
    aceitar: 'Aceitar troca',
    historico: 'Histórico da troca',
    detalhes: 'Detalhes da troca',
  }[tipo];

  return (
    <div
      className="troca-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="troca-modal-titulo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !aceitando) onClose();
      }}
    >
      <div className="troca-modal-card">
        <header className="troca-modal-cabecalho">
          <div className="troca-modal-titulo-grupo">
            <h2 className="troca-modal-titulo" id="troca-modal-titulo">{titulo}</h2>
            <span className="troca-modal-subtitulo">
              Com {parceiro?.nome} • {statusLabel}
            </span>
          </div>
          <button type="button" className="troca-modal-fechar" onClick={onClose} aria-label="Fechar" disabled={aceitando}>
            ✕
          </button>
        </header>

        <div className="troca-modal-corpo">
          {tipo === 'aceitar' ? (
            <div className="troca-modal-detalhes">
              <p className="troca-modal-descricao">
                <strong>{parceiro?.nome}</strong> quer trocar pelo seu serviço <strong>{voce?.servico}</strong>.
                {' '}Escolha o que você quer de {primeiroNome} em troca:
              </p>

              {servicos.length ? (
                <div className="troca-modal-opcoes" role="radiogroup" aria-label={`Serviços de ${primeiroNome}`}>
                  {servicos.map((servico) => (
                    <label
                      key={servico.id}
                      className={`troca-modal-opcao${escolhido === servico.id ? ' troca-modal-opcao--ativa' : ''}`}
                    >
                      <input
                        type="radio"
                        name="servico-em-troca"
                        checked={escolhido === servico.id}
                        onChange={() => setEscolhido(servico.id)}
                      />
                      <span>
                        <strong>{servico.titulo}</strong>
                        {servico.categoria && <small>{servico.categoria}</small>}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="troca-modal-descricao">
                  {primeiroNome} ainda não cadastrou nenhum serviço. Veja o perfil ou converse depois que {primeiroNome} adicionar um.
                </p>
              )}
            </div>
          ) : (
            <div className="troca-modal-detalhes">
              <div className="troca-modal-secao">
                <span className="troca-modal-rotulo">Acordo:</span>
                <p className="troca-modal-acordo">{acordo}</p>
              </div>

              <div className="troca-modal-grid-dados">
                <div>
                  <span className="troca-modal-rotulo">Você oferece:</span>
                  <p className="troca-modal-valor">{voce?.servico}</p>
                </div>
                <div>
                  <span className="troca-modal-rotulo">{primeiroNome} oferece:</span>
                  <p className="troca-modal-valor">{parceiro?.servico}</p>
                </div>
                <div>
                  <span className="troca-modal-rotulo">Match em:</span>
                  <p className="troca-modal-valor">{dataInicio || '—'}</p>
                </div>
                <div>
                  <span className="troca-modal-rotulo">{dataConclusao ? 'Concluída em:' : 'Local:'}</span>
                  <p className="troca-modal-valor">{dataConclusao || parceiro?.localizacao || 'A combinar'}</p>
                </div>
              </div>

              <div className="troca-modal-secao">
                <span className="troca-modal-rotulo">Encontros agendados:</span>
                {agendamentos.length ? (
                  <ul className="troca-modal-encontros">
                    {agendamentos.map((agendamento) => (
                      <li key={agendamento.id}>
                        <span>{formatarDataHora(agendamento.inicio)}</span>
                        <span className={`troca-modal-encontro-status troca-modal-encontro-status--${agendamento.status}`}>
                          {ROTULOS_AGENDAMENTO[agendamento.status] ?? agendamento.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="troca-modal-descricao">Nenhum horário marcado ainda. Combine pelo chat e agende em Agendamentos.</p>
                )}
              </div>
            </div>
          )}
        </div>

        <footer className="troca-modal-rodape">
          <button type="button" className="troca-modal-btn-voltar" onClick={onClose} disabled={aceitando}>
            {tipo === 'aceitar' ? 'Voltar' : 'Fechar'}
          </button>
          {tipo === 'aceitar' && servicos.length > 0 && (
            <button
              type="button"
              className="troca-modal-btn-confirmar"
              disabled={!escolhido || aceitando}
              onClick={() => onConfirmarAceite?.(troca, escolhido)}
            >
              {aceitando ? 'Aceitando…' : 'Aceitar troca'}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
