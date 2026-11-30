<?php

namespace Tests\Feature;

use App\Models\Postagem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PostagemInteracaoTest extends TestCase
{
    use RefreshDatabase;

    public function test_like_and_unlike_update_the_count_without_duplicates(): void
    {
        $postagem = Postagem::factory()->create();
        $ana = User::factory()->create();
        $bia = User::factory()->create();

        $this->actingAs($ana)->postJson("/api/postagens/{$postagem->id}/curtida")
            ->assertOk()->assertJsonPath('data.curtido', true)->assertJsonPath('data.curtidas_count', 1);
        // curtir de novo não duplica
        $this->actingAs($ana)->postJson("/api/postagens/{$postagem->id}/curtida")
            ->assertOk()->assertJsonPath('data.curtidas_count', 1);
        $this->actingAs($bia)->postJson("/api/postagens/{$postagem->id}/curtida")
            ->assertJsonPath('data.curtidas_count', 2);

        $this->getJson('/api/postagens')->assertJsonPath('data.0.curtidas_count', 2);
        $this->actingAs($ana)->getJson('/api/me/curtidas')->assertExactJson(['data' => [$postagem->id]]);

        $this->actingAs($ana)->deleteJson("/api/postagens/{$postagem->id}/curtida")
            ->assertOk()->assertJsonPath('data.curtido', false)->assertJsonPath('data.curtidas_count', 1);
        $this->actingAs($ana)->getJson('/api/me/curtidas')->assertExactJson(['data' => []]);
    }

    public function test_comments_are_listed_in_order_and_counted(): void
    {
        $postagem = Postagem::factory()->create();
        $ana = User::factory()->create(['name' => 'Ana']);

        $this->actingAs($ana)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => '  Adorei!  '])
            ->assertCreated()
            ->assertJsonPath('data.conteudo', 'Adorei!')
            ->assertJsonPath('data.usuario.name', 'Ana')
            ->assertJsonMissingPath('data.usuario.email')
            ->assertJsonPath('meta.comentarios_count', 1);
        $this->actingAs($ana)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => 'Segundo'])->assertCreated();

        $this->actingAs($ana)->getJson("/api/postagens/{$postagem->id}/comentarios")
            ->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.conteudo', 'Adorei!')
            ->assertJsonPath('data.1.conteudo', 'Segundo');
        $this->getJson('/api/postagens')->assertJsonPath('data.0.comentarios_count', 2);
    }

    public function test_comment_is_validated(): void
    {
        $postagem = Postagem::factory()->create();
        $user = User::factory()->create();

        $this->actingAs($user)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => '   '])
            ->assertUnprocessable()->assertJsonValidationErrors('conteudo');
        $this->actingAs($user)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => str_repeat('a', 501)])
            ->assertUnprocessable()->assertJsonValidationErrors('conteudo');
    }

    public function test_only_comment_author_or_post_owner_can_delete_a_comment(): void
    {
        $dono = User::factory()->create();
        $postagem = Postagem::factory()->for($dono, 'usuario')->create();
        $autor = User::factory()->create();
        $intruso = User::factory()->create();

        $id1 = $this->actingAs($autor)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => 'Um'])->json('data.id');
        $id2 = $this->actingAs($autor)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => 'Dois'])->json('data.id');

        $this->actingAs($intruso)->deleteJson("/api/comentarios/{$id1}")->assertForbidden();
        $this->actingAs($autor)->deleteJson("/api/comentarios/{$id1}")->assertOk()->assertJsonPath('meta.comentarios_count', 1);
        $this->actingAs($dono)->deleteJson("/api/comentarios/{$id2}")->assertOk()->assertJsonPath('meta.comentarios_count', 0);
        $this->actingAs($dono)->deleteJson('/api/comentarios/abc')->assertNotFound();
    }

    public function test_guests_cannot_interact_and_deleted_posts_are_hidden(): void
    {
        $postagem = Postagem::factory()->create();
        $this->postJson("/api/postagens/{$postagem->id}/curtida")->assertUnauthorized();
        $this->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => 'Oi'])->assertUnauthorized();
        $this->getJson('/api/me/curtidas')->assertUnauthorized();

        $apagada = Postagem::factory()->create(['status' => 'excluida']);
        $user = User::factory()->create();
        $this->actingAs($user)->postJson("/api/postagens/{$apagada->id}/curtida")->assertNotFound();
        $this->actingAs($user)->getJson("/api/postagens/{$apagada->id}/comentarios")->assertNotFound();
        $this->actingAs($user)->postJson("/api/postagens/{$apagada->id}/comentarios", ['conteudo' => 'Oi'])->assertNotFound();
    }

    public function test_deleting_the_account_removes_its_likes_and_comments(): void
    {
        $postagem = Postagem::factory()->create();
        $user = User::factory()->create();
        $this->actingAs($user)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk();
        $this->actingAs($user)->postJson("/api/postagens/{$postagem->id}/comentarios", ['conteudo' => 'Oi'])->assertCreated();

        $user->delete();

        $this->assertDatabaseCount('postagem_curtidas', 0);
        $this->assertDatabaseCount('postagem_comentarios', 0);
    }
}
