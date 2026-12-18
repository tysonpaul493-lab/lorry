<?php

$origins = array_filter(array_map('trim', explode(',', (string) env('CORS_ALLOWED_ORIGINS', '*'))));

return [
    'paths' => ['api/*', 'broadcasting/auth', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => empty($origins) ? ['*'] : $origins,
    'allowed_origins_patterns' => ['^https?://localhost(:[0-9]+)?$', '^https?://127\.0\.0\.1(:[0-9]+)?$'],
    'allowed_headers' => ['*'],
    'exposed_headers' => ['Content-Disposition'],
    'max_age' => 0,
    'supports_credentials' => true,
];
