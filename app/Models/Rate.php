<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Rate extends Model
{
    protected $fillable = [
        'currency',
        'source',
        'buy_price',
        'sell_price',
        'average_price',
        'last_updated_at',
        'effective_date',
    ];

    protected $casts = [
        'buy_price' => 'decimal:4',
        'sell_price' => 'decimal:4',
        'average_price' => 'decimal:4',
        'last_updated_at' => 'datetime',
        'effective_date' => 'date',
    ];

    public function weighings(): HasMany
    {
        return $this->hasMany(Weighing::class);
    }

    /**
     * Obtiene la tasa efectiva del día actual (o la más reciente disponible).
     */
    public static function current(): ?self
    {
        return static::where('effective_date', '<=', now()->toDateString())
            ->orderByDesc('effective_date')
            ->first();
    }
}