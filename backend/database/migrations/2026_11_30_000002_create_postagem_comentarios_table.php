<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Comentários das postagens do feed.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('postagem_comentarios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('postagem_id')->constrained('postagens')->cascadeOnDelete();
            $table->foreignId('usuario_id')->constrained('users')->cascadeOnDelete();
            $table->text('conteudo');
            $table->timestamps();
            $table->index(['postagem_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('postagem_comentarios');
    }
};
