<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePostagemRequest;
use App\Http\Requests\UpdatePostagemRequest;
use App\Http\Resources\PostagemResource;
use App\Models\Localizacao;
use App\Models\Postagem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class PostagemController extends Controller
{
    // Tipo de atendimento escolhido no filtro => valores da disponibilidade do autor que servem.
    // "Online e Presencial" atende quem procura qualquer um dos dois.
    private const FILTRO_ATENDIMENTO = [
        'Presencial' => ['Presencial', 'Online e Presencial'],
        'Online' => ['Online', 'Online e Presencial'],
    ];

    // Filtros opcionais (todos combinam entre si):
    // ?categoria=Culinária   categoria escolhida ao postar (coluna "categoria")
    // ?cidade=Fortaleza      cidade do perfil do autor
    // ?atendimento=Online    tipo de atendimento da disponibilidade do autor
    // ?busca=manicure        título, texto, categoria, nome ou profissão do autor
    public function index(Request $request): AnonymousResourceCollection
    {
        $filtros = $request->validate([
            'categoria' => ['nullable', 'string', 'max:120'],
            'cidade' => ['nullable', 'string', 'max:50'],
            'atendimento' => ['nullable', Rule::in(array_keys(self::FILTRO_ATENDIMENTO))],
            'busca' => ['nullable', 'string', 'max:120'],
            'usuario' => ['nullable', 'integer'], // publicações de uma pessoa (botão "Ver postagens" do perfil)
        ]);

        return PostagemResource::collection(
            $this->postagensVisiveis()
                ->with('usuario.localizacao')
                ->withCount(['curtidas', 'comentarios']) // curtidas e comentários do card (PR #97)
                ->when($filtros['usuario'] ?? null, fn ($q, $usuarioId) => $q->where('usuario_id', $usuarioId))
                ->when($filtros['categoria'] ?? null, fn ($q, $categoria) => $q->where('categoria', $categoria))
                ->when($filtros['cidade'] ?? null, fn ($q, $cidade) => $q->whereHas(
                    'usuario.localizacao',
                    fn ($local) => $local->where('cidade', $cidade)
                ))
                ->when($filtros['atendimento'] ?? null, fn ($q, $atendimento) => $q->whereHas(
                    'usuario',
                    fn ($autor) => $autor->whereIn('disponibilidade->atendimentos', self::FILTRO_ATENDIMENTO[$atendimento])
                ))
                ->when($filtros['busca'] ?? null, function ($q, $busca): void {
                    $termo = '%'.strtolower($busca).'%';

                    $q->where(function ($pesquisa) use ($termo): void {
                        $pesquisa
                            ->whereRaw('LOWER(titulo) LIKE ?', [$termo])
                            ->orWhereRaw('LOWER(conteudo) LIKE ?', [$termo])
                            ->orWhereRaw('LOWER(categoria) LIKE ?', [$termo])
                            ->orWhereHas('usuario', fn ($autor) => $autor
                                ->whereRaw('LOWER(name) LIKE ?', [$termo])
                                ->orWhereRaw('LOWER(profession) LIKE ?', [$termo])
                            );
                    });
                })
                ->orderByDesc('data_publicacao')
                ->orderByDesc('id')
                ->paginate(15)
                ->withQueryString()
        );
    }

    // GET /postagens/cidades: cidades dos autores que têm publicação no ar (opções do filtro de localização).
    public function cidades(): JsonResponse
    {
        $cidades = Localizacao::query()
            ->whereHas('usuarios', fn ($autor) => $autor->whereHas(
                'postagens',
                fn ($postagem) => $postagem->whereIn('status', ['ativa', 'editada'])
            ))
            ->distinct()
            ->orderBy('cidade')
            ->pluck('cidade');

        return response()->json(['data' => $cidades]);
    }

    private function postagensVisiveis()
    {
        return Postagem::query()->whereIn('status', ['ativa', 'editada']);
    }

    public function store(StorePostagemRequest $request): JsonResponse
{
    $dados = $request->safe()->except('anexo');

    if ($request->hasFile('anexo')) {
        $caminho = $request->file('anexo')->store('postagens', 'public');
        $dados['url_anexo'] = asset('storage/'.$caminho);
    }

    $postagem = $request->user()->postagens()->create(
        $dados + ['data_publicacao' => now(), 'status' => 'ativa']
    );

    return response()->json([
        'message' => 'Postagem criada com sucesso.',
        'data' => new PostagemResource($postagem->load('usuario')),
    ], 201);
}

    public function show(Postagem $postagem): PostagemResource
    {
        abort_if($postagem->status === 'excluida', 404);

        return new PostagemResource($postagem->load('usuario'));
    }

    public function update(UpdatePostagemRequest $request, Postagem $postagem): JsonResponse
    {
        $postagem->update($request->validated() + ['status' => 'editada']);

        return response()->json([
            'message' => 'Postagem atualizada com sucesso.',
            'data' => new PostagemResource($postagem->fresh()->load('usuario')),
        ]);
    }

    public function destroy(Request $request, Postagem $postagem): JsonResponse
    {
        abort_unless(
            $request->user()->id === $postagem->usuario_id && $postagem->status !== 'excluida',
            403
        );
        $postagem->update(['status' => 'excluida']);

        return response()->json(['message' => 'Postagem excluída com sucesso.']);
    }
}
