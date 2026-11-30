<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('community_service_hubs', function (Blueprint $table) {
            if (!Schema::hasColumn('community_service_hubs', 'primary_role')) {
                $table->string('primary_role', 60)->nullable()->after('hub_type');
            }
            if (!Schema::hasColumn('community_service_hubs', 'core_services')) {
                $table->json('core_services')->nullable()->after('primary_role');
            }
        });
    }

    public function down(): void
    {
        Schema::table('community_service_hubs', function (Blueprint $table) {
            if (Schema::hasColumn('community_service_hubs', 'core_services')) {
                $table->dropColumn('core_services');
            }
            if (Schema::hasColumn('community_service_hubs', 'primary_role')) {
                $table->dropColumn('primary_role');
            }
        });
    }
};
