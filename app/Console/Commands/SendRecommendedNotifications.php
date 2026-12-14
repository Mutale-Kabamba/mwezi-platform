<?php

namespace App\Console\Commands;

use App\Services\SmartNotificationService;
use Illuminate\Console\Command;

class SendRecommendedNotifications extends Command
{
    protected $signature = 'mwezi:send-recommended-notifications';

    protected $description = 'Send randomized interaction-based recommended push notifications to installed app users.';

    public function handle(SmartNotificationService $service): int
    {
        $result = $service->sendRecommendedNotifications();

        $this->info(sprintf(
            'Recommended notifications: %d eligible, %d sent, %d skipped.',
            $result['eligible'],
            $result['sent'],
            $result['skipped']
        ));

        return self::SUCCESS;
    }
}
