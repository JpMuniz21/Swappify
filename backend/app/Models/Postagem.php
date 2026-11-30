<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Postagem extends Model
{
    use HasFactory;

    protected $table = 'postagens';

    protected $fillable = [
        'titulo',
        'categoria',
        'conteudo',
        'url_anexo',
        'status',
        'data_publicacao',
    ];

    protected function casts(): array
    {
        return [
            'data_publicacao' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function curtidas(): HasMany
    {
        return $this->hasMany(PostagemCurtida::class, 'postagem_id');
    }

    public function comentarios(): HasMany
    {
        return $this->hasMany(PostagemComentario::class, 'postagem_id');
    }
}
