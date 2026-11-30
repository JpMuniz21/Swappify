<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

// Mantém os campos de perfil usados pelo CRUD de serviços.
// A data de cadastro é atribuída pelo servidor, não pelo formulário.
#[Fillable(['name', 'email', 'password', 'profession', 'bio', 'location_id', 'disponibilidade'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    protected static function booted(): void
    {
        // Também cobre cadastros feitos por outros pontos da aplicação.
        static::creating(function (User $user): void {
            $user->registered_at ??= now()->toDateString();
        });
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime', // Converte datas na leitura.
            'password' => 'hashed', // Nunca armazena a senha em texto.
            'registered_at' => 'date', // Preserva o campo introduzido na dev.
            'disponibilidade' => 'array', // JSON no banco, objeto na API.
            'ultimo_acesso' => 'datetime', // status de atividade no chat
        ];
    }

    // Faixa de atividade mostrada no chat, sem o horário exato (menos invasivo que "visto às 14:32"):
    // online (usou o app nos últimos 2 min) | hoje | semana | antigo | null (nunca registrado)
    public function atividade(): ?string
    {
        $ultimo = $this->ultimo_acesso;

        return match (true) {
            $ultimo === null => null,
            $ultimo->gt(now()->subMinutes(2)) => 'online',
            $ultimo->isToday() => 'hoje',
            $ultimo->gt(now()->subDays(7)) => 'semana',
            default => 'antigo',
        };
    }

    public function localizacao(): BelongsTo
    {
        return $this->belongsTo(Localizacao::class, 'location_id');
    }

    public function servicosProcurados(): HasMany
    {
        return $this->hasMany(ServicoProcurado::class, 'usuario_id')->orderBy('id'); // ordem em que foram adicionados
    }

    public function portfolio(): HasMany
    {
        return $this->hasMany(PortfolioItem::class, 'usuario_id')->orderBy('id'); // ordem em que foram adicionadas
    }

    // "Trocas realizadas" do perfil: agendamentos concluídos em matches de que a pessoa participa
    // (cada sessão concluída conta 1, dos dois lados do match).
    public function trocasRealizadas(): int
    {
        return Agendamento::query()
            ->where('status', 'concluida')
            ->whereHas('troca', fn ($match) => $match->where(
                fn ($participantes) => $participantes
                    ->where('usuario_1_id', $this->id)
                    ->orWhere('usuario_2_id', $this->id)
            ))
            ->count();
    }

    // Taxa de conclusão: dos encontros que já terminaram (concluídos ou cancelados),
    // quantos % foram concluídos. null quando ainda não terminou nenhum.
    public function taxaConclusao(): ?int
    {
        $porStatus = Agendamento::query()
            ->whereIn('status', ['concluida', 'cancelada'])
            ->whereHas('troca', fn ($match) => $match->where(
                fn ($participantes) => $participantes
                    ->where('usuario_1_id', $this->id)
                    ->orWhere('usuario_2_id', $this->id)
            ))
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $finalizados = (int) $porStatus->sum();

        return $finalizados ? (int) round(100 * (int) ($porStatus['concluida'] ?? 0) / $finalizados) : null;
    }

    public function servicos(): HasMany
    {
        return $this->hasMany(Servico::class, 'usuario_id');
    }

    public function postagens(): HasMany
    {
        return $this->hasMany(Postagem::class, 'usuario_id');
    }

    public function interesses(): HasMany
    {
        return $this->hasMany(Interesse::class, 'usuario_id');
    }

    public function matchesIniciados(): HasMany
    {
        return $this->hasMany(Troca::class, 'usuario_1_id');
    }

    public function matchesRecebidos(): HasMany
    {
        return $this->hasMany(Troca::class, 'usuario_2_id');
    }

    public function mensagensEnviadas(): HasMany
    {
        return $this->hasMany(Mensagem::class, 'remetente_id');
    }
}
