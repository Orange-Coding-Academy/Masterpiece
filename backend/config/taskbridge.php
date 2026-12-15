<?php

return [

    /*
    | Default platform currency. The value stored in the "settings" table
    | (key: platform_currency) takes priority when it exists.
    */
    'currency' => env('TASKBRIDGE_CURRENCY', 'JOD'),

    /*
    | Address of the React website. Stripe sends the company back here after paying.
    */
    'frontend_url' => rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/'),

    /*
    | Development administrator created by the AdminSeeder (never in production
    | unless SEED_ADMIN_IN_PRODUCTION=true).
    */
    'seed_admin' => [
        'email' => env('SEED_ADMIN_EMAIL', 'admin@masterpiece.com'),
        'password' => env('SEED_ADMIN_PASSWORD', 'Admin@12345'),
        'reset_password' => env('SEED_ADMIN_RESET_PASSWORD', false),
        'allow_in_production' => env('SEED_ADMIN_IN_PRODUCTION', false),
    ],

];
