<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Mensagem apagada por quem enviou: continua na conversa como "Mensagem apagada" (como no WhatsApp),
// mas o texto e a foto são removidos.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mensagens', function (Blueprint $table) {
            $table->timestamp('apagada_em')->nullable()->after('lida');
        });
    }

    public function down(): void
    {
        Schema::table('mensagens', function (Blueprint $table) {
            $table->dropColumn('apagada_em');
        });
    }
};
