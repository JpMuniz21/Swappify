import { Link, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo-swappify.svg';
import './NaoEncontrada.css';

// Endereço que não existe. Antes ia direto para o Feed sem avisar nada;
// agora explica o que houve e oferece o caminho de volta.
// "Voltar ao início" leva ao Feed: se a pessoa não estiver logada, a RotaProtegida manda para o login.
export default function NaoEncontrada() {
  const navigate = useNavigate();

  return (
    <main className="nao-encontrada">
      <div className="nao-encontrada-card">
        <img src={logo} alt="Swappify" className="nao-encontrada-logo" />
        <p className="nao-encontrada-codigo" aria-hidden="true">404</p>
        <h1>Página não encontrada</h1>
        <p className="nao-encontrada-texto">
          O endereço pode estar errado ou a página pode ter mudado de lugar.
        </p>
        <div className="nao-encontrada-acoes">
          <Link to="/feed" className="nao-encontrada-btn">Voltar ao início</Link>
          <button type="button" className="nao-encontrada-btn nao-encontrada-btn--secundario" onClick={() => navigate(-1)}>
            Página anterior
          </button>
        </div>
      </div>
    </main>
  );
}
