<?php

namespace App\Http\Controllers;

use App\Models\Postagem;
use App\Models\PostagemComentario;
use App\Models\PostagemCurtida;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Curtidas e comentários das postagens do feed (todas as rotas exigem login).
class PostagemInteracaoController extends Controller
{
    // Postagem apagada se comporta como inexistente.
    private function garantirVisivel(Postagem $postagem): void
    {
        abort_if($postagem->status === 'excluida', 404, 'Publicação não encontrada.');
    }

    // GET /me/curtidas → ids das postagens que eu curti (o feed usa para pintar o botão).
    public function minhasCurtidas(Request $request): JsonResponse
    {
        $ids = PostagemCurtida::where('usuario_id', $request->user()->id)->pluck('postagem_id');

        return response()->json(['data' => $ids]);
    }

    // POST /postagens/{postagem}/curtida (curtir de novo não duplica)
    public function curtir(Request $request, Postagem $postagem): JsonResponse
    {
        $this->garantirVisivel($postagem);
        $postagem->curtidas()->firstOrCreate(['usuario_id' => $request->user()->id]);

        return $this->estadoCurtida($postagem, true);
    }

    // DELETE /postagens/{postagem}/curtida
    public function descurtir(Request $request, Postagem $postagem): JsonResponse
    {
        $this->garantirVisivel($postagem);
        $postagem->curtidas()->where('usuario_id', $request->user()->id)->delete();

        return $this->estadoCurtida($postagem, false);
    }

    // GET /postagens/{postagem}/curtidas → quem curtiu (mais recentes primeiro), 20 por página.
    // Só o autor vê a lista: curtir é sinal de interesse no serviço (possíveis clientes),
    // então outras pessoas veem apenas o número de curtidas.
    public function quemCurtiu(Request $request, Postagem $postagem): JsonResponse
    {
        $this->garantirVisivel($postagem);
        abort_unless($postagem->usuario_id === $request->user()->id, 403, 'Só o autor da publicação vê quem curtiu.');

        $pagina = $postagem->curtidas()->with('usuario')->latest()->latest('id')->paginate(20);

        return response()->json([
            'data' => collect($pagina->items())->map(fn (PostagemCurtida $curtida) => [
                'id' => $curtida->usuario->id,
                'name' => $curtida->usuario->name,
                'profession' => $curtida->usuario->profession,
                'avatar_url' => $curtida->usuario->avatar_url,
                'curtiu_em' => $curtida->created_at,
            ]),
            'meta' => [
                'total' => $pagina->total(),
                'pagina' => $pagina->currentPage(),
                'tem_mais' => $pagina->hasMorePages(),
            ],
        ]);
    }

    private function estadoCurtida(Postagem $postagem, bool $curtido): JsonResponse
    {
        return response()->json(['data' => [
            'postagem_id' => $postagem->id,
            'curtido' => $curtido,
            'curtidas_count' => $postagem->curtidas()->count(),
        ]]);
    }

    // GET /postagens/{postagem}/comentarios (mais antigos primeiro, como numa conversa)
    public function comentarios(Postagem $postagem): JsonResponse
    {
        $this->garantirVisivel($postagem);

        $lista = $postagem->comentarios()->with('usuario')->oldest()->oldest('id')->limit(200)->get();

        return response()->json(['data' => $lista->map->paraApi()->values()]);
    }

    // POST /postagens/{postagem}/comentarios
    public function comentar(Request $request, Postagem $postagem): JsonResponse
    {
        $this->garantirVisivel($postagem);
        $request->merge(['conteudo' => trim((string) $request->input('conteudo'))]);
        $dados = $request->validate(
            ['conteudo' => ['required', 'string', 'max:500']],
            ['conteudo.required' => 'Escreva um comentário.', 'conteudo.max' => 'O comentário pode ter no máximo 500 caracteres.']
        );

        $comentario = $postagem->comentarios()->create([
            'usuario_id' => $request->user()->id,
            'conteudo' => $dados['conteudo'],
        ]);

        return response()->json([
            'data' => $comentario->load('usuario')->paraApi(),
            'meta' => ['comentarios_count' => $postagem->comentarios()->count()],
        ], 201);
    }

    // DELETE /comentarios/{comentario}: quem escreveu ou o dono da postagem pode apagar.
    public function excluirComentario(Request $request, PostagemComentario $comentario): JsonResponse
    {
        $meuId = $request->user()->id;
        abort_unless($comentario->usuario_id === $meuId || $comentario->postagem->usuario_id === $meuId, 403);

        $postagem = $comentario->postagem;
        $comentario->delete();

        return response()->json([
            'message' => 'Comentário apagado.',
            'meta' => ['comentarios_count' => $postagem->comentarios()->count()],
        ]);
    }
}
