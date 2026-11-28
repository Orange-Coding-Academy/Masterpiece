<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Adds the TaskBridge profile fields to the default Laravel users table.
 * One users table is shared by all roles: admin, member (students/graduates) and company.
 * The migration name matches the existing "masterpiece" database history, so it is
 * skipped automatically when the database was imported from masterpiece.sql.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('users', 'role')) {
            return;
        }

        Schema::table('users', function (Blueprint $table) {
            $table->string('first_name', 100)->nullable()->after('id');
            $table->string('last_name', 100)->nullable()->after('first_name');
            $table->string('phone', 30)->nullable();
            $table->string('role', 30)->default('member')->index();
            $table->string('status', 30)->default('active')->index();
            $table->string('approval_status', 30)->default('approved')->index();
            $table->string('company_name')->nullable();
            $table->string('company_industry', 150)->nullable();
            $table->string('company_website')->nullable();
            $table->text('company_description')->nullable();
            $table->string('company_logo')->nullable();
            $table->string('university')->nullable();
            $table->string('major')->nullable();
            $table->unsignedSmallInteger('graduation_year')->nullable();
            $table->text('bio')->nullable();
            $table->string('avatar')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
            $table->dropIndex(['status']);
            $table->dropIndex(['approval_status']);
            $table->dropColumn([
                'first_name', 'last_name', 'phone', 'role', 'status', 'approval_status',
                'company_name', 'company_industry', 'company_website', 'company_description',
                'company_logo', 'university', 'major', 'graduation_year', 'bio', 'avatar',
            ]);
        });
    }
};
