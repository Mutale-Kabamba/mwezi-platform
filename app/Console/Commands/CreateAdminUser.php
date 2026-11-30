<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Models\UserPrivacySetting;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class CreateAdminUser extends Command
{
    protected $signature = 'mwezi:create-admin
                            {email : Admin email address}
                            {password : Admin plain-text password}
                            {--name=Mwezi Admin : Admin full name}';

    protected $description = 'Create or update a Mwezi SuperAdmin user account';

    public function handle(): int
    {
        $email = strtolower(trim((string) $this->argument('email')));
        $password = (string) $this->argument('password');
        $name = (string) $this->option('name');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error("Invalid email address: {$email}");
            return self::FAILURE;
        }

        if (strlen($password) < 8) {
            $this->error('Password must be at least 8 characters.');
            return self::FAILURE;
        }

        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'role' => 'admin',
                'admin_scope' => 'System_SuperAdmin',
                'educator_status' => 'approved',
                'preferred_language' => 'en',
                'email_verified_at' => now(),
                'onboarding_completed_at' => now(),
            ]
        );

        UserPrivacySetting::firstOrCreate(
            ['user_id' => $user->id],
            [
                'allow_anonymous_forum_default' => true,
                'share_cycle_with_trusted' => false,
                'share_symptoms_with_trusted' => false,
                'receive_discreet_notifications' => true,
                'data_retention_consent_at' => now(),
            ]
        );

        $verified = Hash::check($password, $user->fresh()->password);

        $this->info("Admin account ready!");
        $this->line("  ID:       {$user->id}");
        $this->line("  Name:     {$user->name}");
        $this->line("  Email:    {$user->email}");
        $this->line("  Role:     {$user->role} ({$user->admin_scope})");
        $this->line("  Password: " . ($verified ? 'VERIFIED OK' : 'MISMATCH'));

        return $verified ? self::SUCCESS : self::FAILURE;
    }
}
