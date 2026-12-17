<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('parent_child_messages', function (Blueprint $table) {
            $table->foreignId('reply_to_message_id')
                ->nullable()
                ->after('shared_resource_id')
                ->constrained('parent_child_messages')
                ->nullOnDelete();
            $table->json('reactions')->nullable()->after('media_url');
            $table->unsignedSmallInteger('audio_duration')->nullable()->after('media_type');
            $table->timestamp('delivered_at')->nullable()->after('media_url');
            $table->timestamp('edited_at')->nullable()->after('read_at');
            $table->timestamp('deleted_for_everyone_at')->nullable()->after('edited_at');
        });
    }

    public function down(): void
    {
        Schema::table('parent_child_messages', function (Blueprint $table) {
            $table->dropConstrainedForeignId('reply_to_message_id');
            $table->dropColumn([
                'reactions',
                'audio_duration',
                'delivered_at',
                'edited_at',
                'deleted_for_everyone_at',
            ]);
        });
    }
};
