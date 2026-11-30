<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PartnerCommunication extends Model
{
    protected $fillable = [
        'hub_id',
        'channel',
        'subject',
        'notes',
        'communicated_at',
        'logged_by',
    ];

    protected function casts(): array
    {
        return [
            'communicated_at' => 'datetime',
        ];
    }

    public function hub(): BelongsTo
    {
        return $this->belongsTo(CommunityServiceHub::class, 'hub_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'logged_by');
    }
}
