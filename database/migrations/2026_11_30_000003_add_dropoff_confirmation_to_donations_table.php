<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('donations')) {
            Schema::table('donations', function (Blueprint $table) {
                if (!Schema::hasColumn('donations', 'dropoff_status')) {
                    $table->string('dropoff_status', 30)->nullable()->after('payment_status'); // awaiting_dropoff, confirmed, cancelled
                }
                if (!Schema::hasColumn('donations', 'dropoff_code')) {
                    $table->string('dropoff_code', 32)->nullable()->index()->after('dropoff_status');
                }
                if (!Schema::hasColumn('donations', 'confirmed_by_user_id')) {
                    $table->foreignId('confirmed_by_user_id')->nullable()->after('dropoff_code')->constrained('users')->nullOnDelete();
                }
                if (!Schema::hasColumn('donations', 'confirmed_at')) {
                    $table->timestamp('confirmed_at')->nullable()->after('confirmed_by_user_id');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('donations')) {
            Schema::table('donations', function (Blueprint $table) {
                if (Schema::hasColumn('donations', 'confirmed_by_user_id')) {
                    $table->dropConstrainedForeignId('confirmed_by_user_id');
                }
                $cols = array_filter(
                    ['dropoff_status', 'dropoff_code', 'confirmed_at'],
                    fn ($col) => Schema::hasColumn('donations', $col)
                );
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
