<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('community_service_hubs')) {
            Schema::table('community_service_hubs', function (Blueprint $table) {
                if (Schema::hasColumn('community_service_hubs', 'free_pads_qty')) {
                    $table->unsignedInteger('free_pads_qty')->default(0)->change();
                }
                if (Schema::hasColumn('community_service_hubs', 'emergency_kits_qty')) {
                    $table->unsignedInteger('emergency_kits_qty')->default(0)->change();
                }
                if (Schema::hasColumn('community_service_hubs', 'current_reusable_pads_stock')) {
                    $table->unsignedInteger('current_reusable_pads_stock')->default(0)->change();
                }
                if (!Schema::hasColumn('community_service_hubs', 'logo_url')) {
                    $table->string('logo_url')->nullable()->after('organization_name');
                }
                if (!Schema::hasColumn('community_service_hubs', 'website_url')) {
                    $table->string('website_url')->nullable()->after('logo_url');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('community_service_hubs')) {
            Schema::table('community_service_hubs', function (Blueprint $table) {
                if (Schema::hasColumn('community_service_hubs', 'free_pads_qty')) {
                    $table->unsignedInteger('free_pads_qty')->default(100)->change();
                }
                if (Schema::hasColumn('community_service_hubs', 'emergency_kits_qty')) {
                    $table->unsignedInteger('emergency_kits_qty')->default(50)->change();
                }
                if (Schema::hasColumn('community_service_hubs', 'current_reusable_pads_stock')) {
                    $table->unsignedInteger('current_reusable_pads_stock')->default(50)->change();
                }
                if (Schema::hasColumn('community_service_hubs', 'website_url')) {
                    $table->dropColumn('website_url');
                }
                if (Schema::hasColumn('community_service_hubs', 'logo_url')) {
                    $table->dropColumn('logo_url');
                }
            });
        }
    }
};
