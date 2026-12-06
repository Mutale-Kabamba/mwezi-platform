<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('parent_child_messages')) {
            Schema::table('parent_child_messages', function (Blueprint $table) {
                if (!Schema::hasColumn('parent_child_messages', 'response_note')) {
                    $table->text('response_note')->nullable()->after('request_status'); // encrypted via model cast
                    $table->timestamp('responded_at')->nullable()->after('response_note');
                    $table->foreignId('responded_by_id')->nullable()->after('responded_at')->constrained('users')->nullOnDelete();
                }
                if (!Schema::hasColumn('parent_child_messages', 'media_path')) {
                    $table->string('media_path')->nullable()->after('body');
                    $table->string('media_type', 20)->nullable()->after('media_path'); // image, video
                    $table->string('media_url')->nullable()->after('media_type');
                }
            });
        }

        if (!Schema::hasTable('push_subscriptions')) {
            Schema::create('push_subscriptions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->string('endpoint', 500);
                $table->string('endpoint_hash', 64)->unique();
                $table->string('public_key', 255)->nullable();
                $table->string('auth_token', 255)->nullable();
                $table->string('content_encoding', 40)->default('aes128gcm');
                $table->string('user_agent', 255)->nullable();
                $table->timestamp('last_notified_at')->nullable();
                $table->timestamps();

                $table->index('user_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');

        if (Schema::hasTable('parent_child_messages')) {
            Schema::table('parent_child_messages', function (Blueprint $table) {
                $cols = [];
                foreach (['responded_by_id', 'response_note', 'responded_at', 'media_path', 'media_type', 'media_url'] as $col) {
                    if (Schema::hasColumn('parent_child_messages', $col)) {
                        $cols[] = $col;
                    }
                }
                if (in_array('responded_by_id', $cols, true)) {
                    $table->dropConstrainedForeignId('responded_by_id');
                    $cols = array_values(array_diff($cols, ['responded_by_id']));
                }
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
