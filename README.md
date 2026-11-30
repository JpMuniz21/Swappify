# Swappify

Frontend em React e JavaScript. O ambiente de desenvolvimento da equipe roda em Docker, sem exigir Node.js ou npm instalados no computador.

## Iniciar o desenvolvimento

Requisitos: Docker Engine com Docker Compose, ou Docker Desktop com integração WSL habilitada.
Na raiz da pasta Swappify (onde está docker-compose.yml), execute:

```sh
docker compose up --build -d
```

Abra http://localhost:8080. O frontend usa a API em http://localhost:8000/api; o Compose configura a origem CORS e a URL da API para esses endereços.

O backend Laravel inicia junto com o frontend. A API fica em http://localhost:8000 e a verificação JSON em http://localhost:8000/api/health. Na primeira inicialização, aguarde a instalação das dependências. Cadastro e login também exigem `backend/.env` configurado com um banco PostgreSQL acessível e as migrations aplicadas; as rotas de verificação não exigem banco.
Edite os arquivos normalmente no editor: as alterações em frontend/src e frontend/public são refletidas automaticamente no navegador.
Node.js e as dependências ficam dentro da imagem Linux; node_modules do computador não é utilizado.

## Comandos da equipe

```sh
# Acompanhar logs
docker compose logs -f frontend

# Parar o ambiente
docker compose down

# Validar o código dentro do container
docker compose exec frontend npm run lint

# Conferir o build dentro do container
docker compose exec frontend npm run build
```

Depois de atualizar frontend/package.json ou frontend/package-lock.json, execute novamente `docker compose up --build -d` para reconstruir o ambiente. A instalação usa npm ci e respeita o lockfile versionado.

Para adicionar uma dependência, use um container temporário que grava os manifests no projeto e mantém node_modules em um volume anônimo:

```sh
docker compose run --rm --no-deps --volume ./frontend:/app --volume /app/node_modules frontend npm install nome-do-pacote
docker compose up --build -d
```

Versione frontend/package.json e frontend/package-lock.json juntos.

## Estrutura

- frontend/src/App.jsx: ponto inicial da interface.
- frontend/src/index.css: estilos globais.
- frontend/src/main.jsx: inicialização do React.
- frontend/public/: arquivos estáticos.
- frontend/Dockerfile: etapas de desenvolvimento, build e produção.
- docker-compose.yml: desenvolvimento com atualização automática.

## Variáveis de ambiente

O backend usa PostgreSQL hospedado no Supabase. Para utilizar cadastro, login e os
demais recursos que gravam dados, crie `backend/.env` a partir de
`backend/.env.example` e preencha `DB_HOST`, `DB_USERNAME` e `DB_PASSWORD` com os
dados do projeto. O arquivo `.env`, o `APP_KEY` e senhas nunca devem ser enviados ao
Git. Reinicie o ambiente com `docker compose up -d` após mudanças.

As variáveis `VITE_` são públicas: não inclua segredos nelas. As variáveis
`VITE_SUPABASE_*` não são necessárias para o funcionamento atual, pois o frontend
se comunica com a API Laravel.

## Backend Laravel

Consulte backend/README.md para detalhes. Para conferir a API: docker compose exec backend php artisan test. Para ver os logs: docker compose logs -f backend.

O projeto já conta com autenticação e perfil de usuário, serviços e categorias,
postagens (curtidas e comentários), interesses, matches, chat, portfólio,
agendamentos e troca de senha.

## Deploy em produção

O `Dockerfile` da raiz prepara uma única aplicação para o Railway: ele compila o
React e o entrega pelo Laravel na mesma origem, inclusive nas rotas `/api`.

No Railway, use a raiz do repositório como diretório de build e configure ao menos:

```text
APP_KEY=<resultado de php artisan key:generate --show>
APP_URL=https://<domínio-da-aplicação>
FRONTEND_URL=https://<domínio-da-aplicação>
DB_CONNECTION=pgsql
DB_HOST=<host-do-Supabase>
DB_PORT=5432
DB_DATABASE=postgres
DB_USERNAME=<usuário-do-Supabase>
DB_PASSWORD=<senha-do-Supabase>
DB_SSLMODE=require
```

Use `RUN_MIGRATIONS=true` apenas no deploy que precisa aplicar migrations; depois,
remova ou altere essa variável para `false`. Antes do deploy final, a branch `dev`
deve entrar em `main` por pull request.
