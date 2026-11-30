<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Categoria da publicação (a mesma lista do catálogo de serviços do perfil), usada no filtro do Feed.
// Além de criar a coluna, classifica as publicações de exemplo que já estavam no banco
// pelo serviço que a pessoa oferece. O título original não muda; nada é apagado.
return new class extends Migration
{
    // categoria => títulos das publicações de exemplo (os que não estiverem no banco são ignorados)
    private const CLASSIFICACAO = [
        'Beleza & Estética' => [
            'Faço suas unhas em gel, troco por corte de cabelo',
            'Cabeleireira troca coloração por maquiagem',
            'Barbeiro troca corte por instalação elétrica',
            'Horário livre para unhas no sábado',
            'Maquiagem social por design de sobrancelhas',
            'Corte e barba por conserto de chuveiro',
            'Design de sobrancelhas por banho e tosa',
            'Escova e hidratação em troca de bolo',
            'Pacote de sobrancelha e cílios',
            'Nail art para noivas',
            'Massagem relaxante em troca de unhas',
            'Tatuador troca arte por design gráfico',
        ],
        'Serviços Gerais' => [
            'Eletricista troca instalação por móveis',
            'Faxina e organização por corte de cabelo',
            'Marceneiro troca móvel planejado por pintura',
            'Instalo seu ventilador em troca de faxina',
            'Monto seus móveis em troca de marmitas',
            'Pinto sua casa e troco por serviço elétrico',
            'Encanador troca conserto por corte de cabelo',
            'Revisão de moto em troca de frete',
            'Cuido do seu jardim em troca de faxina',
            'Frete e mudança em troca de pintura',
            'Contador troca declaração de IR por fotos',
            'Instalo ar-condicionado em troca de móveis',
            'Cuidadora troca horas por serviços de beleza',
        ],
        'Culinária' => [
            'Bolo de aniversário em troca de unhas',
            'Encomendas de docinhos em troca de serviços',
            'Salgados para festa em troca de maquiagem',
        ],
        'Fotografia' => [
            'Procuro fotógrafo para o meu salão',
            'Fotografo seu evento em troca de edição de vídeo',
            'Ensaio fotográfico por social media',
        ],
        'Educação & Aulas' => [
            'Troco reforço de matemática por aulas de violão',
            'Reforço de lógica por aulas de inglês',
        ],
        'Idiomas' => [
            'Traduzo documentos em troca de site',
            'Aulas de inglês em troca de design',
        ],
        'Personal Fitness' => [
            'Personal troca treino por plano alimentar',
            'Consulta nutricional em troca de treino',
            'Yoga em troca de massagem',
        ],
        'Música' => [
            'DJ para sua festa em troca de bolo e salgados',
            'Mixagem por foto de capa',
        ],
        'Cuidados com Pets' => [
            'Banho e tosa em troca de faxina',
            'Banho e tosa para quem troca serviço',
        ],
        'Artesanato & Costura' => [
            'Costuro e ajusto roupas em troca de pintura',
            'Crochê sob encomenda em troca de marmitas',
        ],
        'Design Gráfico' => [
            'Troco logo por edição de vídeo',
            'Ilustro seu personagem',
        ],
        'Edição de Vídeo' => ['Edito seu vídeo, quem faz meu site?'],
        'Marketing & Conteúdo' => ['Planejo seu conteúdo'],
        'Criação de Sites' => ['Dev web procura aulas de violão'],
        'Suporte em Informática' => ['Formatação por aulas de violão'],
    ];

    public function up(): void
    {
        // se alguém já tiver criado a coluna pelo painel do Supabase, só preenche
        if (! Schema::hasColumn('postagens', 'categoria')) {
            Schema::table('postagens', function (Blueprint $table) {
                $table->string('categoria', 60)->nullable()->after('titulo');
            });
        }

        // só mexe em quem ainda está sem categoria (não sobrescreve nada escolhido por alguém)
        foreach (self::CLASSIFICACAO as $categoria => $titulos) {
            DB::table('postagens')
                ->whereNull('categoria')
                ->whereIn('titulo', $titulos)
                ->update(['categoria' => $categoria]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('postagens', 'categoria')) {
            Schema::table('postagens', function (Blueprint $table) {
                $table->dropColumn('categoria');
            });
        }
    }
};
