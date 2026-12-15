<?php

use Illuminate\Support\Facades\Route;

/*
| TaskBridge backend = REST API only (see routes/api.php).
| The website is the separate React app in the "frontend" folder; it talks to
| this API with fetch(). No Blade pages are rendered here.
*/

Route::get('/', fn () => response()->json([
    'success' => true,
    'message' => 'TaskBridge API is running.',
    'api' => url('/api'),
]));
