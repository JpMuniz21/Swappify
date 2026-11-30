import './CompletarPerfil.css';

const ETAPAS = [
  {
    id: 'foto',
    titulo: 'Adicione uma foto',
    tituloConcluido: 'Foto adicionada',
    descricao: 'Deixe seu perfil mais reconhecível.',
    icone: '◉',
  },
  {
    id: 'servico',
    titulo: 'Cadastre um serviço',
    tituloConcluido: 'Serviço cadastrado',
    descricao: 'É assim que outras pessoas encontram você para trocar.',
    icone: '✦',
  },
  {
    id: 'disponibilidade',
    titulo: 'Informe sua disponibilidade',
    tituloConcluido: 'Disponibilidade informada',
    descricao: 'Conte quando e como você pode atender.',
    icone: '◷',
  },
  {
    id: 'cidade',
    titulo: 'Adicione sua cidade',
    tituloConcluido: 'Cidade adicionada',
    descricao: 'Ajuda a encontrar trocas perto de você.',
    icone: '⌖',
  },
];

// Mostra o cartão apenas até a pessoa terminar as quatro informações essenciais
// para aparecer nas descobertas e conseguir participar dos matches.
export default function CompletarPerfil({ usuario, fotoPreenchida, onCompletar = {} }) {
  const progresso = {
    foto: fotoPreenchida ?? Boolean(usuario?.avatar_url),
    servico: Array.isArray(usuario?.servicos) && usuario.servicos.length > 0,
    disponibilidade: Boolean(usuario?.disponibilidade?.dias && usuario?.disponibilidade?.horarios),
    cidade: Boolean(usuario?.localizacao?.cidade),
  };

  const concluidas = ETAPAS.filter(({ id }) => progresso[id]).length;
  const pendentes = ETAPAS.filter(({ id }) => !progresso[id]);

  if (concluidas === ETAPAS.length) return null;

  return (
    <section className="completar-perfil" aria-labelledby="completar-perfil-titulo">
      <div className="completar-perfil-cabecalho">
        <div>
          <p className="completar-perfil-selo">Perfil em construção</p>
          <h2 id="completar-perfil-titulo">Complete seu perfil</h2>
          <p>Faltam alguns detalhes para você aparecer melhor e começar suas trocas.</p>
        </div>
        <strong aria-label={`${concluidas} de ${ETAPAS.length} etapas concluídas`}>
          {concluidas}/{ETAPAS.length}
        </strong>
      </div>

      <div className="completar-perfil-barra" aria-hidden="true">
        <span style={{ width: `${(concluidas / ETAPAS.length) * 100}%` }} />
      </div>

      <div className="completar-perfil-etapas">
        {ETAPAS.map((etapa) => {
          const concluida = progresso[etapa.id];
          const acao = onCompletar[etapa.id];

          return (
            <button
              key={etapa.id}
              type="button"
              className={`completar-perfil-etapa${concluida ? ' completar-perfil-etapa--concluida' : ''}`}
              onClick={acao}
              disabled={concluida || !acao}
            >
              <span className="completar-perfil-icone" aria-hidden="true">
                {concluida ? '✓' : etapa.icone}
              </span>
              <span>
                <b>{concluida ? etapa.tituloConcluido : etapa.titulo}</b>
                <small>{concluida ? 'Etapa concluída' : etapa.descricao}</small>
              </span>
              {!concluida && <em>Completar</em>}
            </button>
          );
        })}
      </div>

      {pendentes.some(({ id }) => id === 'servico') && (
        <p className="completar-perfil-aviso">Sem um serviço oferecido, você não pode receber matches.</p>
      )}
    </section>
  );
}
