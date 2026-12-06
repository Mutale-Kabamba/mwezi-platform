<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('parent_child_messages')) {
            Schema::create('parent_child_messages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('trusted_connection_id')->constrained('trusted_connections')->cascadeOnDelete();
                $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('recipient_id')->constrained('users')->cascadeOnDelete();
                $table->string('message_type', 40)->default('text'); // text, support_request, check_in, shared_resource, encouragement
                $table->string('request_category', 40)->nullable(); // pads_supplies, pain_comfort, school_emergency, talk_question, clinic_help
                $table->string('request_status', 30)->nullable(); // pending, acknowledged, fulfilled
                $table->foreignId('shared_resource_id')->nullable()->constrained('educational_resources')->nullOnDelete();
                $table->text('body'); // encrypted via model cast
                $table->timestamp('read_at')->nullable();
                $table->timestamps();

                $table->index(['trusted_connection_id', 'created_at']);
                $table->index(['recipient_id', 'read_at']);
            });
        }

        if (Schema::hasTable('educational_resources') && !Schema::hasColumn('educational_resources', 'audience_persona')) {
            Schema::table('educational_resources', function (Blueprint $table) {
                $table->string('audience_persona', 40)->nullable()->default('all')->after('format');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('educational_resources') && Schema::hasColumn('educational_resources', 'audience_persona')) {
            Schema::table('educational_resources', function (Blueprint $table) {
                $table->dropColumn('audience_persona');
            });
        }

        Schema::dropIfExists('parent_child_messages');
    }
};
