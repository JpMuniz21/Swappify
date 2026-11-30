<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('denuncias', function (Blueprint $table) {
            $table->id();
            $table->foreignId('denunciante_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('denunciado_id')->constrained('users')->cascadeOnDelete();
            // Mantém a denúncia ligada à conversa para a equipe ter contexto.
            $table->foreignId('match_id')->nullable()->constrained('matches')->nullOnDelete();
            $table->string('motivo', 40);
            $table->text('descricao')->nullable();
            $table->string('status', 20)->default('pendente');
            $table->timestamps();

            $table->index(['status', 'created_at']);
            $table->index(['denunciado_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('denuncias');
    }
};
