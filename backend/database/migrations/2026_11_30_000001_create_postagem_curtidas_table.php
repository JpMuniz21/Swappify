<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Curtidas das postagens do feed: cada pessoa curte uma postagem no máximo uma vez.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('postagem_curtidas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('postagem_id')->constrained('postagens')->cascadeOnDelete();
            $table->foreignId('usuario_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['postagem_id', 'usuario_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('postagem_curtidas');
    }
};
