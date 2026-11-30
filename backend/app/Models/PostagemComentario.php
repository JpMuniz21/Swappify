<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PostagemComentario extends Model
{
    protected $table = 'postagem_comentarios';

    protected $fillable = ['postagem_id', 'usuario_id', 'conteudo'];

    public function postagem(): BelongsTo
    {
        return $this->belongsTo(Postagem::class, 'postagem_id');
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    // Formato devolvido ao frontend (sem dados sensíveis do autor).
    public function paraApi(): array
    {
        return [
            'id' => $this->id,
            'postagem_id' => $this->postagem_id,
            'conteudo' => $this->conteudo,
            'created_at' => $this->created_at,
            'usuario' => [
                'id' => $this->usuario->id,
                'name' => $this->usuario->name,
                'avatar_url' => $this->usuario->avatar_url,
            ],
        ];
    }
}
