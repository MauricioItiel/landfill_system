<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Territory extends Model
{
    protected $fillable = ['territory_name', 'geom', 'municipe', 'state'];

     public function weighings(): HasMany
    {
        return $this->hasMany(Weighing::class);
    }
}

