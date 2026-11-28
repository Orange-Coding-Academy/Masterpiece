<?php

return [

    /*
    | Default platform currency. The value stored in the "settings" table
    | (key: platform_currency) takes priority when it exists.
    */
    'currency' => env('TASKBRIDGE_CURRENCY', 'JOD'),

    /*
    | Student payout processing.
    | "demo" = simulated payout: the database state changes exactly like a real
    | payout, but NO money moves. Every response is labelled as a demo.
    | A real driver (e.g. Stripe Connect transfers) can be added in PayoutService.
    */
    'payout_driver' => env('TASKBRIDGE_PAYOUT_DRIVER', 'demo'),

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
