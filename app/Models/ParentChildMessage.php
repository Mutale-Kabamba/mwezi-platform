<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParentChildMessage extends Model
{
    use HasFactory;

    protected $fillable = [
        'trusted_connection_id',
        'sender_id',
        'recipient_id',
        'message_type',
        'request_category',
        'request_status',
        'shared_resource_id',
        'body',
        'read_at',
    ];

    protected function casts(): array
    {
        return [
            'body' => 'encrypted',
            'read_at' => 'datetime',
        ];
    }

    public function connection(): BelongsTo
    {
        return $this->belongsTo(TrustedConnection::class, 'trusted_connection_id');
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_id');
    }

    public function sharedResource(): BelongsTo
    {
        return $this->belongsTo(EducationalResource::class, 'shared_resource_id');
    }
}
