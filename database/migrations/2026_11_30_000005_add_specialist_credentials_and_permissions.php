<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'primary_track')) {
                $table->string('primary_track', 50)->nullable()->after('clinical_specialty');
            }
            if (!Schema::hasColumn('users', 'professional_tracks')) {
                $table->json('professional_tracks')->nullable()->after('primary_track');
            }
            if (!Schema::hasColumn('users', 'credential_verification_status')) {
                $table->string('credential_verification_status', 30)->default('unsubmitted')->after('hpcz_verification_notes');
            }
            if (!Schema::hasColumn('users', 'credential_submitted_at')) {
                $table->timestamp('credential_submitted_at')->nullable()->after('credential_verification_status');
            }
            if (!Schema::hasColumn('users', 'credential_reviewed_at')) {
                $table->timestamp('credential_reviewed_at')->nullable()->after('credential_submitted_at');
            }
            if (!Schema::hasColumn('users', 'credential_reviewed_by')) {
                $table->foreignId('credential_reviewed_by')->nullable()->after('credential_reviewed_at')->constrained('users')->nullOnDelete();
            }
            if (!Schema::hasColumn('users', 'credential_review_notes')) {
                $table->text('credential_review_notes')->nullable()->after('credential_reviewed_by');
            }
            if (!Schema::hasColumn('users', 'portal_permissions')) {
                $table->json('portal_permissions')->nullable()->after('credential_review_notes');
            }
        });

        Schema::table('user_documents', function (Blueprint $table) {
            if (!Schema::hasColumn('user_documents', 'document_type')) {
                $table->string('document_type', 40)->default('other')->after('title');
            }
            if (!Schema::hasColumn('user_documents', 'storage_disk')) {
                $table->string('storage_disk', 20)->default('public')->after('file_path');
            }
        });

        // Backfill already-verified HPCZ clinicians so existing production accounts keep full access
        DB::table('users')
            ->where('role', 'health_reviewer')
            ->where('hpcz_verification_status', 'verified')
            ->where('credential_verification_status', 'unsubmitted')
            ->update([
                'primary_track' => 'clinician_midwife',
                'professional_tracks' => json_encode(['clinician_midwife']),
                'credential_verification_status' => 'approved',
                'credential_reviewed_at' => now(),
                'portal_permissions' => json_encode([
                    'create_courses',
                    'review_approve_content',
                    'manage_clinical_care',
                    'manage_luna_knowledge',
                ]),
            ]);
    }

    public function down(): void
    {
        Schema::table('user_documents', function (Blueprint $table) {
            if (Schema::hasColumn('user_documents', 'storage_disk')) {
                $table->dropColumn('storage_disk');
            }
            if (Schema::hasColumn('user_documents', 'document_type')) {
                $table->dropColumn('document_type');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            foreach ([
                'portal_permissions',
                'credential_review_notes',
                'credential_reviewed_by',
                'credential_reviewed_at',
                'credential_submitted_at',
                'credential_verification_status',
                'professional_tracks',
                'primary_track',
            ] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    if ($col === 'credential_reviewed_by') {
                        $table->dropConstrainedForeignId('credential_reviewed_by');
                    } else {
                        $table->dropColumn($col);
                    }
                }
            }
        });
    }
};
