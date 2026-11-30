<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PostagemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'usuario_id' => $this->usuario_id,
            'titulo' => $this->titulo,
            'categoria' => $this->categoria,
            'conteudo' => $this->conteudo,
            'url_anexo' => $this->url_anexo,
            'data_publicacao' => $this->data_publicacao,
            'status' => $this->status,
            // index já traz as contagens (withCount); nas outras respostas conta na hora
            'curtidas_count' => (int) ($this->curtidas_count ?? $this->curtidas()->count()),
            'comentarios_count' => (int) ($this->comentarios_count ?? $this->comentarios()->count()),
                        'usuario' => [
                'id' => $this->usuario->id,
                'name' => $this->usuario->name,
                'profession' => $this->usuario->profession,
                'avatar_url' => $this->usuario->avatar_url,
                // cidade do perfil (o filtro de localização do Feed usa a mesma)
                'cidade' => $this->usuario->localizacao?->cidade,
            ],
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
