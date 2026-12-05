# PHP-FPM for the Zentask API (ADR-010, ADR-033).
FROM php:8.5-fpm-bookworm

# PostgreSQL driver (the image ships only SQLite) and the tools Composer needs.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev git unzip \
    && docker-php-ext-install pdo_pgsql \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
# The entrypoint runs Composer as root inside the container.
ENV COMPOSER_ALLOW_SUPERUSER=1

WORKDIR /app

COPY docker/entrypoint.sh /usr/local/bin/app-entrypoint
RUN chmod +x /usr/local/bin/app-entrypoint

ENTRYPOINT ["app-entrypoint"]
CMD ["php-fpm"]
