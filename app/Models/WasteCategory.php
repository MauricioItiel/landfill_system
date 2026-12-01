<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class WasteCategory extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'description',
        'examples',
        'tax_fee_tm_usd',
        'tax_fee_kg_usd',
        'is_active',
    ];

    protected $casts = [
        'tax_fee_tm_usd' => 'float',
        'tax_fee_kg_usd' => 'float',
        'is_active' => 'boolean',
    ];

    public function weighings(): HasMany
    {
        return $this->hasMany(Weighing::class);
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }
}