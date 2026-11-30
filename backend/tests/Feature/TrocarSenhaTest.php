<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

// Troca de senha pela tela de Configurações (PATCH /me com password + current_password).
class TrocarSenhaTest extends TestCase
{
    use RefreshDatabase;

    public function test_changes_password_with_current_password(): void
    {
        $user = User::factory()->create(); // senha da factory: "password"

        $this->actingAs($user)->patchJson('/api/me', [
            'current_password' => 'password',
            'password' => 'NovaSenha123',
            'password_confirmation' => 'NovaSenha123',
        ])->assertOk()->assertJsonMissingPath('data.password');

        $this->assertTrue(Hash::check('NovaSenha123', $user->fresh()->password));
        $this->actingAs($user->fresh())->getJson('/api/me')->assertOk(); // continua logado

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/logout');
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])->assertStatus(422);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'NovaSenha123'])->assertOk();
    }

    public function test_requires_correct_current_password_confirmation_and_min_length(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->patchJson('/api/me', [
            'current_password' => 'errada',
            'password' => 'NovaSenha123',
            'password_confirmation' => 'NovaSenha123',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->actingAs($user)->patchJson('/api/me', [
            'password' => 'NovaSenha123',
            'password_confirmation' => 'NovaSenha123',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->actingAs($user)->patchJson('/api/me', [
            'current_password' => 'password',
            'password' => 'NovaSenha123',
            'password_confirmation' => 'Diferente123',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->actingAs($user)->patchJson('/api/me', [
            'current_password' => 'password',
            'password' => 'curta',
            'password_confirmation' => 'curta',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->assertTrue(Hash::check('password', $user->fresh()->password)); // nada mudou
    }
}
