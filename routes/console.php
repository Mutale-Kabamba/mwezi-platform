<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// 3 Automatic Daily Cycle Log Push Reminders (Morning, Afternoon, Evening · Zambia CAT / Africa/Lusaka)
Schedule::command('mwezi:send-cycle-reminders morning')
    ->dailyAt('08:00')
    ->timezone('Africa/Lusaka')
    ->withoutOverlapping();

Schedule::command('mwezi:send-cycle-reminders afternoon')
    ->dailyAt('13:00')
    ->timezone('Africa/Lusaka')
    ->withoutOverlapping();

Schedule::command('mwezi:send-cycle-reminders evening')
    ->dailyAt('19:30')
    ->timezone('Africa/Lusaka')
    ->withoutOverlapping();

// Random Interaction-Based Recommended Push Notifications (10:30 AM & 4:30 PM, capped at 1/user/day)
Schedule::command('mwezi:send-recommended-notifications')
    ->twiceDailyAt(10, 16, 30)
    ->timezone('Africa/Lusaka')
    ->withoutOverlapping();

// Daily Companion Cycle Readiness Alerts
Schedule::command('mwezi:send-companion-alerts')
    ->dailyAt('07:30')
    ->timezone('Africa/Lusaka')
    ->withoutOverlapping();
