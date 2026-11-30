<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PartnerMou extends Model
{
    protected $fillable = [
        'hub_id',
        'title',
        'status',
        'signed_at',
        'expires_at',
        'document_path',
        'document_name',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'signed_at' => 'date',
            'expires_at' => 'date',
        ];
    }

    public function hub(): BelongsTo
    {
        return $this->belongsTo(CommunityServiceHub::class, 'hub_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
