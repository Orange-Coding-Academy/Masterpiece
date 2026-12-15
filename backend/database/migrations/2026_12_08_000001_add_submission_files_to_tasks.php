<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What the student sends with the finished work:
 *   submission_link  - a link, for example a GitHub repository
 *   submission_files - the uploaded files, saved as a list:
 *                      [{"name": "index.php", "path": "submissions/5/abc.php", "size": 1200, "type": "text/x-php"}]
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (! Schema::hasColumn('tasks', 'submission_link')) {
                $table->string('submission_link', 500)->nullable()->after('submission_description');
            }
            if (! Schema::hasColumn('tasks', 'submission_files')) {
                $table->json('submission_files')->nullable()->after('submission_link');
            }
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropColumn(['submission_link', 'submission_files']);
        });
    }
};
