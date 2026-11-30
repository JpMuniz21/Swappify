<?php

namespace App\Http\Controllers;

use App\Http\Resources\PerfilPublicoResource;
use App\Models\Bloqueio;
use App\Models\User;
use Illuminate\Http\Request;

// Perfil de outra pessoa (só leitura), aberto a partir do feed, match, favoritos e chat.
class PerfilPublicoController extends Controller
{
    // GET /api/usuarios/{usuario}
    public function show(Request $request, User $usuario): PerfilPublicoResource
    {
        // Para ambos os lados, perfil bloqueado se comporta como inexistente.
        abort_if(Bloqueio::existeEntre($request->user()->id, $usuario->id), 404);

        return new PerfilPublicoResource(
            $usuario->load(['localizacao', 'servicos.categoria', 'servicosProcurados', 'portfolio'])
        );
    }
}
