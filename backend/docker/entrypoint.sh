#!/bin/sh
# Prepares the application, then starts PHP-FPM.
#
# backend/ is mounted into the container so that code changes apply
# immediately. The mount hides anything installed into /app during the
# image build, so dependencies are installed here, at start: the first
# start downloads them, later starts only check they are up to date.
set -e

if [ "$1" = 'php-fpm' ]; then
    composer install --no-interaction --no-progress

    php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

    # PHP-FPM workers run as www-data and write the cache and logs.
    mkdir -p var
    chown -R www-data:www-data var
fi

exec "$@"
