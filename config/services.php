<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'broadpay' => [
        'base_url' => env('BROADPAY_BASE_URL', env('LENCO_BASE_URL', 'https://api.lenco.co/access/v2')),
        'merchant_id' => env('BROADPAY_MERCHANT_ID', ''),
        'api_key' => env('BROADPAY_API_KEY', env('LENCO_SECRET_KEY', '')),
        'api_secret' => env('BROADPAY_API_SECRET', env('LENCO_SECRET_KEY', '')),
        'webhook_secret' => env('BROADPAY_WEBHOOK_SECRET', ''),
    ],

    'lenco' => [
        'base_url' => env('LENCO_BASE_URL', 'https://api.lenco.co/access/v2'),
        'api_name' => env('LENCO_API_NAME', 'MUX'),
        'secret_key' => env('LENCO_SECRET_KEY', ''),
        'public_key' => env('LENCO_PUBLIC_KEY', ''),
        'currency' => env('LENCO_CURRENCY', 'ZMW'),
    ],

    'gemini' => [
        'api_key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
        'timeout' => env('GEMINI_TIMEOUT', 30),
    ],

    'zedtranslate' => [
        'api_key' => env('ZEDTRANSLATE_API_KEY', 'ZED_d26c1753d45849c9a02777ef46b0951d'),
        'base_url' => env('ZEDTRANSLATE_BASE_URL', 'https://api.zedtranslate.com/v1'),
    ],

    'hpcz' => [
        'endpoint' => env('HPCZ_VERIFICATION_ENDPOINT', ''),
        'api_key' => env('HPCZ_VERIFICATION_API_KEY', ''),
    ],

    'sms' => [
        'driver' => env('SMS_DRIVER', env('MWEZI_SMS_DRIVER', 'log')),
        'endpoint' => env('AFRICASTALKING_SMS_ENDPOINT', 'https://api.africastalking.com/version1/messaging'),
        'username' => env('AFRICASTALKING_USERNAME', 'sandbox'),
        'api_key' => env('AFRICASTALKING_API_KEY', ''),
        'textbee_base_url' => env('TEXTBEE_BASE_URL', 'https://api.textbee.dev/api/v1'),
        'textbee_api_key' => env('TEXTBEE_API_KEY', ''),
        'textbee_device_id' => env('TEXTBEE_DEVICE_ID', ''),
    ],

];
