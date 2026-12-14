<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('cycle_logs') && ! Schema::hasColumn('cycle_logs', 'flow_color')) {
            Schema::table('cycle_logs', function (Blueprint $table) {
                $table->string('flow_color', 40)->nullable()->after('flow_intensity');
            });
        }

        if (! Schema::hasTable('missed_cycle_logs')) {
            Schema::create('missed_cycle_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->date('expected_date');
                $table->unsignedSmallInteger('days_late');
                $table->string('delay_band', 20);
                $table->text('possible_causes')->nullable();
                $table->text('notes')->nullable();
                $table->text('guidance_summary')->nullable();
                $table->string('recommended_action', 40)->default('monitor');
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('missed_cycle_logs');

        if (Schema::hasTable('cycle_logs') && Schema::hasColumn('cycle_logs', 'flow_color')) {
            Schema::table('cycle_logs', function (Blueprint $table) {
                $table->dropColumn('flow_color');
            });
        }
    }
};
