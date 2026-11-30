<?php

use App\Http\Controllers\AccountController; // Controller responsável pelo cadastro e pelo próprio perfil.
use App\Http\Controllers\ServicoController;
use App\Http\Controllers\PostagemController;
use App\Http\Controllers\PostagemInteracaoController;
use App\Http\Controllers\InteresseController;
use App\Http\Controllers\MatchController;
use App\Http\Controllers\ServicoProcuradoController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ChatController; // Registra os endereços HTTP.
use App\Http\Controllers\SegurancaChatController;
use App\Http\Controllers\AgendamentoController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\PerfilPublicoController;
use App\Http\Controllers\MinhasTrocasController;
use App\Http\Controllers\AvaliacaoController;
use App\Http\Middleware\RegistrarAcesso; // anota o último acesso (status de atividade no chat)

// Este arquivo é incluído por web.php para ter cookies, sessão e proteção CSRF.
// FRONTEND: as URLs começam em http://localhost:8000/api; consultar docs/usuarios.md.
Route::prefix('api')->middleware('auth.session')->group(function (): void {
    Route::get('/csrf-token', [AccountController::class, 'csrfToken']); // Inicializa a sessão e fornece o token CSRF.
    Route::post('/register', [AccountController::class, 'store'])->middleware('throttle:5,1'); // Limita cadastro a 5 tentativas/minuto.
    Route::post('/login', [AccountController::class, 'login'])->middleware('throttle:5,1'); // Limita tentativas de senha.

    Route::middleware(['auth:web', 'throttle:60,1', RegistrarAcesso::class])->group(function (): void { // Exige login e limita requisições.
        // O catálogo também exige sessão para respeitar bloqueios entre usuários.
        Route::apiResource('servicos', ServicoController::class)->only(['index', 'store', 'show', 'update', 'destroy']);
        Route::apiResource('postagens', PostagemController::class)
            ->parameters(['postagens' => 'postagem'])
            ->only(['store', 'update', 'destroy']);
        // Curtidas e comentários das postagens do feed
        Route::get('/me/curtidas', [PostagemInteracaoController::class, 'minhasCurtidas']);
        Route::post('/postagens/{postagem}/curtida', [PostagemInteracaoController::class, 'curtir']);
        Route::delete('/postagens/{postagem}/curtida', [PostagemInteracaoController::class, 'descurtir']);
        Route::get('/postagens/{postagem}/curtidas', [PostagemInteracaoController::class, 'quemCurtiu']); // quem curtiu (só o autor)
        Route::get('/postagens/{postagem}/comentarios', [PostagemInteracaoController::class, 'comentarios']);
        Route::post('/postagens/{postagem}/comentarios', [PostagemInteracaoController::class, 'comentar']);
        Route::delete('/comentarios/{comentario}', [PostagemInteracaoController::class, 'excluirComentario']);
        Route::apiResource('interesses', InteresseController::class)
            ->parameters(['interesses' => 'interesse'])
            ->only(['index', 'store', 'destroy']);
        Route::apiResource('matches', MatchController::class)
            ->parameters(['matches' => 'match'])
            ->only(['index', 'show']);
        Route::post('/matches/{match}/cancelar', [MatchController::class, 'cancelar']); // Desfaz o match (status "cancelado").
        // "O que eu procuro" do perfil
        Route::get('/me/procurados', [ServicoProcuradoController::class, 'index']);
        Route::post('/me/procurados', [ServicoProcuradoController::class, 'store']);
        Route::delete('/me/procurados/{procurado}', [ServicoProcuradoController::class, 'destroy']);
        // Perfil de outra pessoa, só leitura (sem e-mail, bairro ou CEP)
        Route::get('/usuarios/{usuario}', [PerfilPublicoController::class, 'show'])->whereNumber('usuario');
        // Tela Minhas Trocas: trocas (com status pelos agendamentos) + solicitações recebidas
        Route::get('/me/trocas', [MinhasTrocasController::class, 'index']);
        // Recusar (ou desfazer a recusa de) uma solicitação de troca recebida
        Route::post('/me/solicitacoes/{usuario}/recusar', [MinhasTrocasController::class, 'recusar'])->whereNumber('usuario');
        Route::delete('/me/solicitacoes/{usuario}/recusar', [MinhasTrocasController::class, 'desfazerRecusa'])->whereNumber('usuario');
        // Avaliações: avaliar um encontro concluído e ver as recebidas por alguém (só as já visíveis)
        Route::post('/agendamentos/{agendamento}/avaliacao', [AvaliacaoController::class, 'store'])->whereNumber('agendamento');
        Route::get('/usuarios/{usuario}/avaliacoes', [AvaliacaoController::class, 'index'])->whereNumber('usuario');
        // Portfólio do perfil (POST é multipart: imagem + titulo)
        Route::get('/me/portfolio', [PortfolioController::class, 'index']);
        Route::post('/me/portfolio', [PortfolioController::class, 'store']);
        Route::patch('/me/portfolio/{item}', [PortfolioController::class, 'update'])->whereNumber('item'); // só o título
        Route::delete('/me/portfolio/{item}',[PortfolioController::class, 'destroy'])->whereNumber('item');
        Route::get('/me', [AccountController::class, 'show']); // Consulta a própria conta.
        Route::patch('/me', [AccountController::class, 'update']); // Altera os campos enviados.
        Route::post('/me/avatar', [AccountController::class, 'avatar']); // Envia a foto de perfil (arquivo, não JSON).
        Route::delete('/me', [AccountController::class, 'destroy']); // Exclui a conta confirmando a senha.
        Route::get('/conversas', [ChatController::class, 'conversas']);
        Route::get('/me/mensagens/nao-lidas', [ChatController::class, 'naoLidas']); // contador da barra lateral e sininho
        // IDs são números; outro valor responde 404 (no Postgres, comparar texto com bigint daria erro 500).
        Route::get('/conversas/{idMatch}/mensagens', [ChatController::class, 'mensagens'])
            ->whereNumber('idMatch');
        Route::post('/conversas/{idMatch}/mensagens', [ChatController::class, 'enviar'])
            ->whereNumber('idMatch');
        // apagar uma mensagem minha (fica "Mensagem apagada" para os dois)
        Route::delete('/conversas/{idMatch}/mensagens/{mensagem}', [ChatController::class, 'apagar'])
            ->whereNumber(['idMatch', 'mensagem']);
        // Segurança do chat: denúncia fica pendente para análise; bloqueio encerra a conversa para os dois.
        Route::post('/conversas/{idMatch}/denuncias', [SegurancaChatController::class, 'denunciar'])
            ->whereNumber('idMatch');
        Route::post('/conversas/{idMatch}/bloqueio', [SegurancaChatController::class, 'bloquear'])
            ->whereNumber('idMatch');
        Route::post('/logout', [AccountController::class, 'logout']); // Encerra a sessão atual.
        Route::apiResource('agendamentos', AgendamentoController::class)
            ->parameters(['agendamentos' => 'agendamento'])
            ->only(['index', 'store', 'update']);
    });

});
