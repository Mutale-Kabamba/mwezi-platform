<?php

namespace App\Console\Commands;

use App\Services\SmartNotificationService;
use Illuminate\Console\Command;

class SendCycleLogReminders extends Command
{
    protected $signature = 'mwezi:send-cycle-reminders {slot=morning : Reminder slot (morning, afternoon, or evening)}';

    protected $description = 'Send automatic Morning, Afternoon, or Evening cycle log push reminders to users on cycles.';

    public function handle(SmartNotificationService $service): int
    {
        $slot = strtolower((string) $this->argument('slot'));
        if (! in_array($slot, SmartNotificationService::SLOTS, true)) {
            $this->error("Invalid slot '{$slot}'. Expected morning, afternoon, or evening.");

            return self::FAILURE;
        }

        $result = $service->sendCycleLogReminders($slot);

        $this->info(sprintf(
            'Cycle reminders [%s]: %d eligible, %d sent, %d skipped.',
            $result['slot'],
            $result['eligible'],
            $result['sent'],
            $result['skipped']
        ));

        return self::SUCCESS;
    }
}
