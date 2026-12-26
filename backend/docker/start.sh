#!/bin/sh
# Runs every time the server starts on Render.
set -e
cd /var/www/html

# Render tells us which port to use
PORT="${PORT:-10000}"
sed -i "s/^Listen .*/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:[0-9]*>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# Links for uploaded files, and faster config
php artisan storage:link --force || true
php artisan config:cache
php artisan route:cache

# Create or update the database tables
php artisan migrate --force

# First start only: fill the empty database with the demo data
if [ "${SEED_ON_EMPTY:-false}" = "true" ]; then
    php artisan app:seed-if-empty
fi

chown -R www-data:www-data storage bootstrap/cache
exec apache2-foreground
