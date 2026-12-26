# TaskBridge API (Laravel) for Render. PHP 8.4: the Symfony 8 packages in composer.lock need it.
# Render builds this file and runs the container. It sets $PORT (usually 10000).
FROM php:8.4-apache

# PHP extensions the project needs: MySQL, zip (to read .zip/.docx files), bcmath, intl
RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip libzip-dev libicu-dev ca-certificates \
    && docker-php-ext-install pdo_mysql zip bcmath intl opcache \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*

# Apache serves the "public" folder of Laravel
ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
RUN sed -ri 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/*.conf /etc/apache2/apache2.conf \
    && sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

# Bigger uploads (task files up to 20 MB each)
RUN { \
      echo 'upload_max_filesize=25M'; \
      echo 'post_max_size=210M'; \
      echo 'memory_limit=256M'; \
      echo 'max_execution_time=120'; \
    } > /usr/local/etc/php/conf.d/taskbridge.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/html

# Install the PHP packages first (faster rebuilds)
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

# Then the project files
COPY . .
RUN composer dump-autoload --optimize --no-dev \
    && php artisan package:discover --ansi \
    && mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs storage/app/public \
    && chown -R www-data:www-data storage bootstrap/cache \
    && sed -i 's/\r$//' docker/start.sh

# sh + removing Windows line endings, so the script works even when it was saved on Windows
CMD ["sh", "docker/start.sh"]
