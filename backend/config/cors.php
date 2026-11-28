<?php

/*
| Cross-Origin Resource Sharing for the separate frontend.
| The frontend (e.g. http://localhost/Masterpiece2/frontend or a Live Server on :5500)
| calls this API from another origin, so /api/* must allow it.
| Authentication uses Bearer tokens (no cookies), so credentials are not needed.
*/

return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_map('trim', explode(',', env('CORS_ALLOWED_ORIGINS', '*'))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => false,
];
