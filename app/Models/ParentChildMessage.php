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
        'response_note',
        'responded_at',
        'responded_by_id',
        'shared_resource_id',
        'reply_to_message_id',
        'body',
        'media_path',
        'media_type',
        'audio_duration',
        'media_url',
        'reactions',
        'delivered_at',
        'read_at',
        'edited_at',
        'deleted_for_everyone_at',
    ];

    protected function casts(): array
    {
        return [
            'body' => 'encrypted',
            'response_note' => 'encrypted',
            'reactions' => 'array',
            'audio_duration' => 'integer',
            'responded_at' => 'datetime',
            'delivered_at' => 'datetime',
            'read_at' => 'datetime',
            'edited_at' => 'datetime',
            'deleted_for_everyone_at' => 'datetime',
        ];
    }

    public function replyTo(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reply_to_message_id');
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

    public function respondedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responded_by_id');
    }

    public function sharedResource(): BelongsTo
    {
        return $this->belongsTo(EducationalResource::class, 'shared_resource_id');
    }
}
