<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('educational_resources')) {
            Schema::table('educational_resources', function (Blueprint $table) {
                if (!Schema::hasColumn('educational_resources', 'course_group_slug')) {
                    $table->string('course_group_slug', 120)->nullable()->index()->after('slug');
                }
                if (!Schema::hasColumn('educational_resources', 'course_title')) {
                    $table->string('course_title', 200)->nullable()->after('course_group_slug');
                }
                if (!Schema::hasColumn('educational_resources', 'module_order')) {
                    $table->unsignedInteger('module_order')->nullable()->after('course_title');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('educational_resources')) {
            Schema::table('educational_resources', function (Blueprint $table) {
                $cols = array_filter(
                    ['course_group_slug', 'course_title', 'module_order'],
                    fn ($col) => Schema::hasColumn('educational_resources', $col)
                );
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
