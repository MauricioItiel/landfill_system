<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WeighingPhoto extends Model
{
    protected $fillable = [
        'weighing_id',
        'capture_type',
        'camera_position',
        'file_path',
    ];

    protected $casts = [
        'capture_type' => 'string', // entry | exit
        'camera_position' => 'string', // front | rear | side
    ];

    public function weighing(): BelongsTo
    {
        return $this->belongsTo(Weighing::class);
    }

    public function getUrlAttribute(): string
    {
        return asset('storage/' . $this->file_path);
    }

    public function isEntry(): bool
    {
        return $this->capture_type === 'entry';
    }

    public function isExit(): bool
    {
        return $this->capture_type === 'exit';
    }
}