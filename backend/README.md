# TaskBridge — Backend (Laravel REST API)

This folder is the **API only**. It renders no pages; every route returns JSON.
The website is in the sibling folder `../frontend`.

```bash
composer install
composer require laravel/sanctum   # if not installed yet
php artisan migrate
php artisan db:seed
php artisan storage:link
php artisan serve                   # → http://127.0.0.1:8000/api
```

- Routes: `routes/api.php`
- Controllers: `app/Http/Controllers/Api` and `app/Http/Controllers/Api/Admin`
- Auth: Laravel Sanctum tokens (`Authorization: Bearer <token>`), CORS enabled for `/api/*` (`config/cors.php`)
- Endpoint reference: `docs/API.md`
- Tests: `php artisan test`

See `../README.md` for the full project description and login credentials.
