<?php

return [
    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'ap-south-1'),
    ],

    'razorpay' => [
        'key_id' => env('RAZORPAY_KEY_ID'),
        'key_secret' => env('RAZORPAY_KEY_SECRET'),
        'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET'),
    ],

    'sms_otp' => [
        'driver' => env('SMS_OTP_DRIVER', 'log'),
        'api_key' => env('SMS_OTP_API_KEY'),
        'sender_id' => env('SMS_OTP_SENDER_ID', 'FR8PLS'),
        'template_id' => env('SMS_OTP_TEMPLATE_ID'),
    ],

    'fcm' => [
        'project_id' => env('FCM_PROJECT_ID'),
        'server_key' => env('FCM_SERVER_KEY'),
    ],

    'osm' => [
        'nominatim_url' => env('OSM_NOMINATIM_URL', 'https://nominatim.openstreetmap.org'),
        'osrm_url' => env('OSRM_BASE_URL', 'https://router.project-osrm.org'),
        'user_agent' => env('OSM_USER_AGENT', 'FR8Pulse-Logistics/1.0'),
    ],
];
