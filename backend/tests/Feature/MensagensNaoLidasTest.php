<?php

namespace Tests\Feature;

use App\Models\Servico;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MensagensNaoLidasTest extends TestCase
{
    use RefreshDatabase;

    private function criarMatch(User $a, User $b): int
    {
        $servicoDeA = Servico::factory()->create(['usuario_id' => $a->id, 'titulo' => "Serviço de {$a->id}"]);
        $servicoDeB = Servico::factory()->create(['usuario_id' => $b->id, 'titulo' => "Serviço de {$b->id}"]);
        $this->actingAs($a)->postJson('/api/interesses', ['servico_id' => $servicoDeB->id])->assertCreated();

        return $this->actingAs($b)->postJson('/api/interesses', ['servico_id' => $servicoDeA->id])
            ->assertCreated()->json('meta.match_id');
    }

    private function enviar(User $quem, int $matchId, string $texto): void
    {
        $this->actingAs($quem)->postJson("/api/conversas/{$matchId}/mensagens", ['conteudo' => $texto])->assertCreated();
    }

    public function test_counts_unread_per_conversation_and_clears_when_opened(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create(['name' => 'Bia']);
        $caio = User::factory()->create(['name' => 'Caio']);
        $comBia = $this->criarMatch($ana, $bia);
        $comCaio = $this->criarMatch($ana, $caio);

        $this->enviar($bia, $comBia, 'Oi!');
        $this->enviar($bia, $comBia, 'Tudo bem?');
        $this->enviar($ana, $comBia, 'Oi, Bia'); // minhas mensagens não contam
        $this->travel(1)->minutes();
        $this->enviar($caio, $comCaio, 'Bom dia');

        $this->actingAs($ana)->getJson('/api/me/mensagens/nao-lidas')
            ->assertOk()
            ->assertJsonPath('total', 3)
            ->assertJsonCount(2, 'conversas');

        // conversa com atividade mais recente primeiro, com contagem e última mensagem
        $this->actingAs($ana)->getJson('/api/conversas')
            ->assertOk()
            ->assertJsonPath('0.id_match', $comCaio)
            ->assertJsonPath('0.nao_lidas', 1)
            ->assertJsonPath('0.ultima_mensagem.conteudo', 'Bom dia')
            ->assertJsonPath('1.id_match', $comBia)
            ->assertJsonPath('1.nao_lidas', 2)
            ->assertJsonPath('1.ultima_mensagem.minha', true)
            ->assertJsonPath('0.meu_servico', "Serviço de {$ana->id}")
            ->assertJsonPath('0.servico_do_outro', "Serviço de {$caio->id}");

        // abrir a conversa marca como lida
        $this->actingAs($ana)->getJson("/api/conversas/{$comBia}/mensagens")->assertOk();
        $this->actingAs($ana)->getJson('/api/me/mensagens/nao-lidas')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('conversas.0.outro.nome', 'Caio');

        // para a Bia, só a mensagem da Ana conta (as dela mesma não)
        $this->actingAs($bia)->getJson('/api/me/mensagens/nao-lidas')->assertOk()->assertJsonPath('total', 1);
    }

    public function test_canceled_match_messages_do_not_count(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);
        $this->enviar($bia, $match, 'Oi!');
        $this->actingAs($ana)->postJson("/api/matches/{$match}/cancelar")->assertOk();

        $this->actingAs($ana)->getJson('/api/me/mensagens/nao-lidas')->assertOk()->assertJsonPath('total', 0);
    }
}
