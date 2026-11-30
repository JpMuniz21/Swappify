<?php

namespace Tests\Feature;

use App\Models\Servico;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

// Foto no chat (botão "+").
class ChatAnexoTest extends TestCase
{
    use RefreshDatabase;

    // PNG 1x1 real (o container não tem GD para gerar imagens falsas).
    private static function png(string $nome = 'foto.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($nome, base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        ));
    }

    private function criarMatch(User $a, User $b): int
    {
        $servicoDeA = Servico::factory()->create(['usuario_id' => $a->id]);
        $servicoDeB = Servico::factory()->create(['usuario_id' => $b->id]);
        $this->actingAs($a)->postJson('/api/interesses', ['servico_id' => $servicoDeB->id])->assertCreated();

        return $this->actingAs($b)->postJson('/api/interesses', ['servico_id' => $servicoDeA->id])
            ->assertCreated()->json('meta.match_id');
    }

    public function test_sends_photo_alone_or_with_text_and_shows_in_conversation(): void
    {
        Storage::fake('public');
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);

        $soFoto = $this->actingAs($ana)->post("/api/conversas/{$match}/mensagens", ['anexo' => self::png()], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('conteudo', '')
            ->json('anexo_url');
        $this->assertStringContainsString('/storage/mensagens/', $soFoto);
        Storage::disk('public')->assertExists('mensagens/'.basename($soFoto));

        $this->actingAs($ana)->post("/api/conversas/{$match}/mensagens", [
            'conteudo' => 'Olha o resultado!',
            'anexo' => self::png('resultado.png'),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('conteudo', 'Olha o resultado!');

        $this->actingAs($bia)->getJson("/api/conversas/{$match}/mensagens")
            ->assertOk()->assertJsonCount(2)->assertJsonPath('0.anexo_url', $soFoto);

        // a prévia da lista sabe que a última tem foto
        $this->actingAs($bia)->getJson('/api/conversas')->assertOk()->assertJsonPath('0.ultima_mensagem.foto', true);
    }

    public function test_needs_text_or_photo_and_only_images(): void
    {
        Storage::fake('public');
        $ana = User::factory()->create();
        $match = $this->criarMatch($ana, User::factory()->create());

        $this->actingAs($ana)->postJson("/api/conversas/{$match}/mensagens", [])->assertUnprocessable();
        $this->actingAs($ana)->post("/api/conversas/{$match}/mensagens", [
            'anexo' => UploadedFile::fake()->create('virus.exe', 10),
        ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('anexo');
        // texto continua funcionando como antes
        $this->actingAs($ana)->postJson("/api/conversas/{$match}/mensagens", ['conteudo' => 'Oi'])->assertCreated();
    }

    public function test_sender_deletes_message_for_both_and_photo_file_goes_away(): void
    {
        Storage::fake('public');
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);
        $mensagem = $this->actingAs($ana)->post("/api/conversas/{$match}/mensagens", [
            'conteudo' => 'Foto errada',
            'anexo' => self::png(),
        ], ['Accept' => 'application/json'])->assertCreated()->json();

        // a outra pessoa não pode apagar
        $this->actingAs($bia)->deleteJson("/api/conversas/{$match}/mensagens/{$mensagem['id_mensagem']}")->assertForbidden();

        $this->actingAs($ana)->deleteJson("/api/conversas/{$match}/mensagens/{$mensagem['id_mensagem']}")
            ->assertOk()
            ->assertJsonPath('apagada', true)
            ->assertJsonPath('conteudo', '')
            ->assertJsonPath('anexo_url', null);
        Storage::disk('public')->assertMissing('mensagens/'.basename($mensagem['anexo_url']));

        // continua na conversa como apagada, para os dois, e não conta como não lida
        $this->actingAs($bia)->getJson('/api/me/mensagens/nao-lidas')->assertOk()->assertJsonPath('total', 0);
        $this->actingAs($bia)->getJson("/api/conversas/{$match}/mensagens")
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.apagada', true);
        $this->actingAs($bia)->getJson('/api/conversas')->assertOk()->assertJsonPath('0.ultima_mensagem.apagada', true);

        // mensagem de outra conversa não pode ser apagada por esta rota
        $outroMatch = $this->criarMatch($ana, User::factory()->create());
        $this->actingAs($ana)->deleteJson("/api/conversas/{$outroMatch}/mensagens/{$mensagem['id_mensagem']}")->assertNotFound();
    }

    public function test_deleting_account_removes_chat_photos(): void
    {
        Storage::fake('public');
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);
        $url = $this->actingAs($bia)->post("/api/conversas/{$match}/mensagens", ['anexo' => self::png()], ['Accept' => 'application/json'])
            ->assertCreated()->json('anexo_url');

        $this->actingAs($ana)->deleteJson('/api/me', ['current_password' => 'password'])->assertNoContent();

        Storage::disk('public')->assertMissing('mensagens/'.basename($url));
    }
}
