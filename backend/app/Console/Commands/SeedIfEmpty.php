<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/**
 * Fills the database with the demo data, but only when it is empty.
 * Used when the server starts on Render (SEED_ON_EMPTY=true), so restarting
 * the server never creates the demo data twice.
 */
class SeedIfEmpty extends Command
{
    protected $signature = 'app:seed-if-empty';

    protected $description = 'Seed the demo data only if the users table is empty';

    public function handle(): int
    {
        if (User::query()->exists()) {
            $this->info('The database already has data. Nothing to seed.');

            return self::SUCCESS;
        }

        $this->info('Empty database: adding the demo data...');
        $this->call('db:seed', ['--force' => true]);

        return self::SUCCESS;
    }
}
