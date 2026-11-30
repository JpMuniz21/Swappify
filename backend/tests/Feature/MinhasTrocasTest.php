<?php

namespace Tests\Feature;

use App\Models\Agendamento;
use App\Models\Servico;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MinhasTrocasTest extends TestCase
{
    use RefreshDatabase;

    // match entre duas pessoas, pelo mesmo caminho do app (interesses recíprocos)
    private function criarMatch(User $a, User $b): int
    {
        $servicoDeA = Servico::factory()->create(['usuario_id' => $a->id, 'titulo' => "Serviço de {$a->name}"]);
        $servicoDeB = Servico::factory()->create(['usuario_id' => $b->id, 'titulo' => "Serviço de {$b->name}"]);
        $this->actingAs($a)->postJson('/api/interesses', ['servico_id' => $servicoDeB->id])->assertCreated();

        return $this->actingAs($b)->postJson('/api/interesses', ['servico_id' => $servicoDeA->id])
            ->assertCreated()->json('meta.match_id');
    }

    private function agendamento(int $matchId, User $criador, string $status, int $diasAPartirDeHoje = 1): void
    {
        Agendamento::query()->create([
            'match_id' => $matchId,
            'criado_por_id' => $criador->id,
            'inicio' => now()->addDays($diasAPartirDeHoje),
            'status' => $status,
        ]);
    }

    private function item(array $lista, string $id): array
    {
        $achado = collect($lista)->firstWhere('id', $id);
        $this->assertNotNull($achado, "item {$id} não veio na lista");

        return $achado;
    }

    public function test_status_comes_from_match_and_appointments(): void
    {
        $ana = User::factory()->create(['name' => 'Ana']);
        $bia = User::factory()->create(['name' => 'Bia']);
        $caio = User::factory()->create(['name' => 'Caio']);
        $dani = User::factory()->create(['name' => 'Dani']);

        $emAndamento = $this->criarMatch($ana, $bia);
        $this->agendamento($emAndamento, $bia, 'pendente', 3);
        $this->agendamento($emAndamento, $ana, 'confirmada', 2);

        $concluida = $this->criarMatch($ana, $caio);
        $this->agendamento($concluida, $ana, 'concluida', -5);

        $cancelada = $this->criarMatch($ana, $dani);
        $this->actingAs($ana)->postJson("/api/matches/{$cancelada}/cancelar")->assertOk();

        $resposta = $this->actingAs($ana)->getJson('/api/me/trocas')->assertOk();
        $lista = $resposta->json('data');

        $andamento = $this->item($lista, "troca-{$emAndamento}");
        $this->assertSame('em_andamento', $andamento['status']);
        $this->assertSame('Bia', $andamento['outro']['name']);
        $this->assertSame('Serviço de Ana', $andamento['meus_servicos'][0]['titulo']);
        $this->assertSame('Serviço de Bia', $andamento['servicos_do_outro'][0]['titulo']);
        $this->assertSame('confirmada', $andamento['proximo_agendamento']['status']); // o mais próximo
        $this->assertCount(2, $andamento['agendamentos']);

        $feita = $this->item($lista, "troca-{$concluida}");
        $this->assertSame('concluida', $feita['status']);
        $this->assertNotNull($feita['concluida_em']);

        $this->assertSame('cancelada', $this->item($lista, "troca-{$cancelada}")['status']);

        $resposta->assertJsonPath('meta.metricas', ['ativas' => 1, 'aguardando' => 0, 'concluidas' => 1]);
    }

    public function test_received_interest_without_match_is_a_request(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create(['name' => 'Bia']);
        $unhas = Servico::factory()->create(['usuario_id' => $ana->id, 'titulo' => 'Unhas']);
        $cilios = Servico::factory()->create(['usuario_id' => $ana->id, 'titulo' => 'Cílios']);
        $bolo = Servico::factory()->create(['usuario_id' => $bia->id, 'titulo' => 'Bolo']);

        // a Bia favoritou dois serviços da Ana: vira UMA solicitação
        $this->actingAs($bia)->postJson('/api/interesses', ['servico_id' => $unhas->id])->assertCreated();
        $this->actingAs($bia)->postJson('/api/interesses', ['servico_id' => $cilios->id])->assertCreated();

        $resposta = $this->actingAs($ana)->getJson('/api/me/trocas')->assertOk();
        $pedido = $this->item($resposta->json('data'), "solicitacao-{$bia->id}");

        $this->assertSame('aguardando_voce', $pedido['status']);
        $this->assertEqualsCanonicalizing(['Unhas', 'Cílios'], collect($pedido['meus_servicos'])->pluck('titulo')->all());
        $this->assertSame([['id' => $bolo->id, 'titulo' => 'Bolo', 'categoria' => $bolo->categoria->nome]], $pedido['servicos_do_outro']);
        $resposta->assertJsonPath('meta.metricas.aguardando', 1);

        // quem enviou não vê nada como "aguardando você"
        $this->actingAs($bia)->getJson('/api/me/trocas')->assertOk()->assertJsonCount(0, 'data');

        // aceitar = a Ana favorita um serviço da Bia: vira troca em andamento e a solicitação some
        $this->actingAs($ana)->postJson('/api/interesses', ['servico_id' => $bolo->id])
            ->assertCreated()->assertJsonPath('meta.match_criado', true);

        $depois = $this->actingAs($ana)->getJson('/api/me/trocas')->assertOk();
        $this->assertSame(['em_andamento'], collect($depois->json('data'))->pluck('status')->all());
    }

    public function test_refused_request_disappears_without_affecting_the_other_person_and_can_be_undone(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $unhas = Servico::factory()->create(['usuario_id' => $ana->id]);
        $this->actingAs($bia)->postJson('/api/interesses', ['servico_id' => $unhas->id])->assertCreated();

        $this->actingAs($ana)->getJson('/api/me/trocas')->assertJsonPath('meta.metricas.aguardando', 1);

        $this->actingAs($ana)->postJson("/api/me/solicitacoes/{$bia->id}/recusar")->assertOk();
        $this->actingAs($ana)->postJson("/api/me/solicitacoes/{$bia->id}/recusar")->assertOk(); // repetir não duplica
        $this->assertDatabaseCount('solicitacoes_recusadas', 1);

        $this->actingAs($ana)->getJson('/api/me/trocas')
            ->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('meta.metricas.aguardando', 0);
        // a Bia continua com o favorito dela (não é avisada nem perde nada)
        $this->actingAs($bia)->getJson('/api/interesses')->assertOk()->assertJsonCount(1, 'data');

        // desfazer: volta a aparecer
        $this->actingAs($ana)->deleteJson("/api/me/solicitacoes/{$bia->id}/recusar")->assertOk();
        $this->actingAs($ana)->getJson('/api/me/trocas')->assertJsonPath('meta.metricas.aguardando', 1);

        $this->actingAs($ana)->postJson("/api/me/solicitacoes/{$ana->id}/recusar")->assertStatus(422);
    }

    public function test_canceled_match_does_not_come_back_as_request(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);
        $this->actingAs($bia)->postJson("/api/matches/{$match}/cancelar")->assertOk();

        $lista = $this->actingAs($ana)->getJson('/api/me/trocas')->assertOk()->json('data');

        $this->assertSame(['cancelada'], collect($lista)->pluck('status')->all());
    }

    public function test_only_own_trades_and_requires_login(): void
    {
        $ana = User::factory()->create();
        $this->criarMatch(User::factory()->create(), User::factory()->create());

        $this->actingAs($ana)->getJson('/api/me/trocas')->assertOk()->assertJsonCount(0, 'data');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/me/trocas')->assertUnauthorized();
    }
}
