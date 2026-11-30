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
                if (!Schema::hasColumn('donations', 'resource_category')) {
                    $table->string('resource_category', 30)->default('money')->after('donation_type'); // money, materials, other_resources
                }
                if (!Schema::hasColumn('donations', 'item_description')) {
                    $table->string('item_description', 255)->nullable()->after('resource_category');
                }
                if (!Schema::hasColumn('donations', 'quantity')) {
                    $table->unsignedInteger('quantity')->nullable()->after('item_description');
                }
                if (!Schema::hasColumn('donations', 'unit')) {
                    $table->string('unit', 50)->nullable()->after('quantity');
                }
            });
        }

        if (!Schema::hasTable('partner_mous')) {
            Schema::create('partner_mous', function (Blueprint $table) {
                $table->id();
                $table->foreignId('hub_id')->constrained('community_service_hubs')->cascadeOnDelete();
                $table->string('title');
                $table->string('status', 30)->default('draft'); // draft, active, expired
                $table->date('signed_at')->nullable();
                $table->date('expires_at')->nullable();
                $table->string('document_path')->nullable();
                $table->string('document_name')->nullable();
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('partner_communications')) {
            Schema::create('partner_communications', function (Blueprint $table) {
                $table->id();
                $table->foreignId('hub_id')->constrained('community_service_hubs')->cascadeOnDelete();
                $table->string('channel', 30)->default('whatsapp'); // whatsapp, email, phone, meeting
                $table->string('subject');
                $table->text('notes')->nullable();
                $table->timestamp('communicated_at')->nullable();
                $table->foreignId('logged_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('house_rules')) {
            Schema::create('house_rules', function (Blueprint $table) {
                $table->id();
                $table->string('category', 30)->default('app'); // app, community, distribution, report_desk
                $table->string('title');
                $table->text('body');
                $table->boolean('is_active')->default(true);
                $table->unsignedInteger('sort_order')->default(0);
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('admin_documents')) {
            Schema::create('admin_documents', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->string('category', 40)->default('sop'); // sop, safeguarding, partnership, legal, other
                $table->text('description')->nullable();
                $table->string('file_path')->nullable();
                $table->string('file_name')->nullable();
                $table->unsignedBigInteger('file_size')->nullable();
                $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_documents');
        Schema::dropIfExists('house_rules');
        Schema::dropIfExists('partner_communications');
        Schema::dropIfExists('partner_mous');

        if (Schema::hasTable('donations')) {
            Schema::table('donations', function (Blueprint $table) {
                $cols = array_filter(
                    ['resource_category', 'item_description', 'quantity', 'unit'],
                    fn ($col) => Schema::hasColumn('donations', $col)
                );
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
