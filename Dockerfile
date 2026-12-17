FROM php:8.2-apache

RUN apt-get update && apt-get install -y --no-install-recommends libpng-dev \
    && docker-php-ext-install mysqli gd \
    && rm -rf /var/lib/apt/lists/*

COPY main/ /var/www/html/main/

RUN mkdir -p /var/www/html/main/qrcodes \
    /var/www/html/main/Student/submissions \
    /var/www/html/main/Teacher/lecture_materials \
    /var/www/html/main/Teacher/uploads \
    /var/www/html/main/Management/notices \
    && chown -R www-data:www-data /var/www/html/main

EXPOSE 80
