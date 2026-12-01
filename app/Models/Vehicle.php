<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\SoftDeletes;

class Vehicle extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'plate',
        'responsible_name',
        'responsible_id_number',
        'vehicle_type',
        'tare_weight',
        'status',
        'observations',
    ];

    protected $casts = [
        'tare_weight' => 'integer',
        'status' => 'string', // exempt | private | municipal | inactive
    ];

    public function weighings(): HasMany
    {
        return $this->hasMany(Weighing::class);
    }

    public function photos(): HasManyThrough
    {
        return $this->hasManyThrough(
            WeighingPhoto::class,
            Weighing::class,
            'vehicle_id',
            'weighing_id'
        );
    }

    public function isExempt(): bool
    {
        return $this->status === 'exempt';
    }

    public function isMunicipal(): bool
    {
        return $this->status === 'municipal';
    }

    public function isActive(): bool
    {
        return $this->status !== 'inactive';
    }
}