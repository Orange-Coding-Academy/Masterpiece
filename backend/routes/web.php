<?php

use Illuminate\Support\Facades\Route;

/*
| TaskBridge backend = REST API only (see routes/api.php).
| The website itself lives in the separate "frontend" folder (HTML, CSS, JavaScript)
| and talks to this API with fetch(). No Blade pages are rendered here.
*/

Route::get('/', fn () => response()->json([
    'success' => true,
    'message' => 'TaskBridge API is running. Open the frontend folder in your browser.',
    'api' => url('/api'),
]));
