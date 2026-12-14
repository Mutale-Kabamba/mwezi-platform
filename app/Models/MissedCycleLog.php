<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MissedCycleLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'expected_date',
        'days_late',
        'delay_band',
        'possible_causes',
        'notes',
        'guidance_summary',
        'recommended_action',
    ];

    protected function casts(): array
    {
        return [
            'expected_date' => 'date:Y-m-d',
            'days_late' => 'integer',
            'possible_causes' => 'encrypted:array',
            'notes' => 'encrypted',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
