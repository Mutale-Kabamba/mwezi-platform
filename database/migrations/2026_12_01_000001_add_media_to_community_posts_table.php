<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('community_posts')) {
            Schema::table('community_posts', function (Blueprint $table) {
                if (!Schema::hasColumn('community_posts', 'media_path')) {
                    $table->string('media_path')->nullable()->after('body');
                }
                if (!Schema::hasColumn('community_posts', 'media_type')) {
                    $table->string('media_type', 20)->nullable()->after('media_path');
                }
                if (!Schema::hasColumn('community_posts', 'media_url')) {
                    $table->string('media_url')->nullable()->after('media_type');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('community_posts')) {
            Schema::table('community_posts', function (Blueprint $table) {
                $cols = array_values(array_filter(
                    ['media_path', 'media_type', 'media_url'],
                    fn ($col) => Schema::hasColumn('community_posts', $col)
                ));
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
