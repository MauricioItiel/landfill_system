<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Builder;

class Weighing extends Model
{
    use SoftDeletes;

    // ==========================================
    // CONSTANTES DE ESTADO
    // ==========================================
    public const STATUS_IN_PROGRESS = 'in_progress';
    public const STATUS_PAID = 'paid';
    public const STATUS_EXONERATED = 'exonerated';

    public const STATUSES = [
        self::STATUS_IN_PROGRESS,
        self::STATUS_PAID,
        self::STATUS_EXONERATED,
    ];

    // Tipos de pago (basados en el status del vehículo)
    public const PAYMENT_TYPE_EXEMPT = 'exempt';
    public const PAYMENT_TYPE_PRIVATE = 'private';
    public const PAYMENT_TYPE_MUNICIPAL = 'municipal';

    // ==========================================
    // FILLABLE
    // ==========================================
    protected $fillable = [
        'ticket_number',
        'vehicle_id',
        'waste_category_id',
        'territory_id',
        'rate_id',
        'operator_id',
        'entry_weight',
        'exit_weight',
        'net_weight',
        'entry_at',
        'exit_at',
        'payment_type',
        'payable_weight',
        'rate_usd_to_ves',
        'subtotal_usd',
        'total_amount_usd',
        'total_amount_ves',
        'status',
        'observations',
        'payment_method',
        'payment_reference',
    ];

    // ==========================================
    // CASTS (float para evitar problemas con JS)
    // ==========================================
    protected $casts = [
        'entry_weight' => 'integer',
        'exit_weight' => 'integer',
        'net_weight' => 'integer',
        'entry_at' => 'datetime',
        'exit_at' => 'datetime',
        'payable_weight' => 'float',       // ✅ float en lugar de decimal:4
        'rate_usd_to_ves' => 'float',      // ✅ float en lugar de decimal:4
        'subtotal_usd' => 'float',         // ✅ float en lugar de decimal:4
        'total_amount_usd' => 'float',     // ✅ float en lugar de decimal:4
        'total_amount_ves' => 'float',     // ✅ float en lugar de decimal:4
    ];

    // ==========================================
    // BOOT - Generador de ticket_number
    // ==========================================
    protected static function booted(): void
    {
        static::creating(function (Weighing $weighing) {
            if (empty($weighing->ticket_number)) {
                $year = now()->format('Y');
                
                // Buscar el último ticket del año actual
                $lastTicket = static::whereYear('created_at', $year)
                    ->orderBy('id', 'desc')
                    ->first();
                
                if ($lastTicket && preg_match('/T-' . $year . '-(\d+)/', $lastTicket->ticket_number, $matches)) {
                    $nextNumber = ((int) $matches[1]) + 1;
                } else {
                    $nextNumber = 1;
                }
                
                $weighing->ticket_number = sprintf('T-%s-%08d', $year, $nextNumber);
            }
        });
    }

    // ==========================================
    // RELACIONES
    // ==========================================
    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function wasteCategory(): BelongsTo
    {
        return $this->belongsTo(WasteCategory::class);
    }

    public function territory(): BelongsTo
    {
        return $this->belongsTo(Territory::class);
    }

    public function rate(): BelongsTo
    {
        return $this->belongsTo(Rate::class);
    }

    public function operator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'operator_id');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(WeighingPhoto::class);
    }

    public function entryPhoto(): HasOne
    {
        return $this->hasOne(WeighingPhoto::class)->where('capture_type', 'entry');
    }

    public function exitPhoto(): HasOne
    {
        return $this->hasOne(WeighingPhoto::class)->where('capture_type', 'exit');
    }

    // ==========================================
    // ACCESSORS
    // ==========================================
    
    /**
     * Peso neto en toneladas métricas.
     */
    public function getNetWeightTonsAttribute(): float
    {
        return round(($this->net_weight ?? 0) / 1000, 4);
    }

    /**
     * Verifica si el pesaje está completado (pagado o exonerado).
     */
    public function getIsCompletedAttribute(): bool
    {
        return in_array($this->status, [
            self::STATUS_PAID,
            self::STATUS_EXONERATED,
        ]);
    }

    /**
     * Verifica si el pesaje está en progreso.
     */
    public function getIsInProgressAttribute(): bool
    {
        return $this->status === self::STATUS_IN_PROGRESS;
    }

    /**
     * Verifica si el vehículo es exonerado (no paga).
     */
    public function getIsExemptAttribute(): bool
    {
        return $this->payment_type === self::PAYMENT_TYPE_EXEMPT;
    }

    /**
     * Determina el estado final basado en el tipo de pago.
     * Si es exonerado → exonerated, si no → paid
     */
    public function getFinalStatusAttribute(): string
    {
        return $this->is_exempt ? self::STATUS_EXONERATED : self::STATUS_PAID;
    }

    /**
     * Monto total en USD formateado.
     */
    public function getFormattedTotalUsdAttribute(): string
    {
        return '$' . number_format((float) ($this->total_amount_usd ?? 0), 2);
    }

    /**
     * Monto total en VES formateado.
     */
    public function getFormattedTotalVesAttribute(): string
    {
        return 'Bs. ' . number_format((float) ($this->total_amount_ves ?? 0), 2);
    }

    /**
     * Texto legible del tipo de pago.
     */
    public function getPaymentTypeLabelAttribute(): string
    {
        return match ($this->payment_type) {
            self::PAYMENT_TYPE_EXEMPT => 'Exonerado',
            self::PAYMENT_TYPE_PRIVATE => 'Particular',
            self::PAYMENT_TYPE_MUNICIPAL => 'Municipal',
            default => ucfirst($this->payment_type ?? 'N/A'),
        };
    }

    /**
     * Texto legible del estado.
     */
    public function getStatusLabelAttribute(): string
    {
        return match ($this->status) {
            self::STATUS_IN_PROGRESS => 'En Progreso',
            self::STATUS_PAID => 'Pagado',
            self::STATUS_EXONERATED => 'Exonerado',
            default => ucfirst($this->status ?? 'N/A'),
        };
    }

    // ==========================================
    // SCOPES
    // ==========================================
    
    /**
     * Pesajes en progreso (vehículos dentro del relleno).
     */
    public function scopeInProgress(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_IN_PROGRESS);
    }

    /**
     * Pesajes pagados (particulares que pagaron).
     */
    public function scopePaid(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PAID);
    }

    /**
     * Pesajes exonerados (no pagan, pero se registran).
     */
    public function scopeExonerated(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_EXONERATED);
    }

    /**
     * Pesajes finalizados (pagados + exonerados).
     */
    public function scopeCompleted(Builder $query): Builder
    {
        return $query->whereIn('status', [
            self::STATUS_PAID,
            self::STATUS_EXONERATED,
        ]);
    }

    /**
     * Pesajes del día de hoy.
     */
    public function scopeToday(Builder $query): Builder
    {
        return $query->whereDate('entry_at', today());
    }

    /**
     * Pesajes de un mes específico.
     */
    public function scopeMonth(Builder $query, int $month, int $year): Builder
    {
        return $query->whereMonth('entry_at', $month)
                     ->whereYear('entry_at', $year);
    }

    /**
     * Pesajes de un año específico.
     */
    public function scopeYear(Builder $query, int $year): Builder
    {
        return $query->whereYear('entry_at', $year);
    }

    /**
     * Pesajes de un territorio específico.
     */
    public function scopeByTerritory(Builder $query, int $territoryId): Builder
    {
        return $query->where('territory_id', $territoryId);
    }
}