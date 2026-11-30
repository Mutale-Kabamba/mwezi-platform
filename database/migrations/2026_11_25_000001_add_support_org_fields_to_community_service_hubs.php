<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('community_service_hubs', function (Blueprint $table) {
            if (!Schema::hasColumn('community_service_hubs', 'google_maps_url')) {
                $table->string('google_maps_url', 500)->nullable()->after('address');
            }
            if (!Schema::hasColumn('community_service_hubs', 'coordinator_email')) {
                $table->string('coordinator_email')->nullable()->after('contact_phone');
            }
        });
    }

    public function down(): void
    {
        Schema::table('community_service_hubs', function (Blueprint $table) {
            if (Schema::hasColumn('community_service_hubs', 'google_maps_url')) {
                $table->dropColumn('google_maps_url');
            }
            if (Schema::hasColumn('community_service_hubs', 'coordinator_email')) {
                $table->dropColumn('coordinator_email');
            }
        });
    }
};
