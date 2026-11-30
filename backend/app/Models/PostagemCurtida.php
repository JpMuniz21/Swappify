<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PostagemCurtida extends Model
{
    protected $table = 'postagem_curtidas';

    protected $fillable = ['postagem_id', 'usuario_id'];

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function postagem(): BelongsTo
    {
        return $this->belongsTo(Postagem::class, 'postagem_id');
    }
}
