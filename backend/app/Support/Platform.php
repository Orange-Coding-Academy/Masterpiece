<?php

namespace App\Support;

use App\Models\Setting;
use Throwable;

/**
 * Small helpers for Blade layouts. Falls back gracefully if the database is not
 * ready yet (for example before the first migration).
 */
class Platform
{
    public static function currency(): string
    {
        try {
            return Setting::currency();
        } catch (Throwable) {
            return (string) config('taskbridge.currency', 'JOD');
        }
    }
}
