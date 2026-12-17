FROM php:8.6-apache

RUN apt-get update && apt-get install -y --no-install-recommends libpng-dev \
    && docker-php-ext-install mysqli gd \
    && rm -rf /var/lib/apt/lists/*

COPY index.php /var/www/html/index.php
COPY main/ /var/www/html/main/

RUN mkdir -p /var/www/html/main/qrcodes \
    /var/www/html/main/Student/submissions \
    /var/www/html/main/Teacher/lecture_materials \
    /var/www/html/main/Teacher/uploads \
    /var/www/html/main/Management/notices \
    && chown -R www-data:www-data /var/www/html/main

EXPOSE 80

CMD ["sh", "-c", "PORT=${PORT:-80}; sed -i \"s/Listen 80/Listen ${PORT}/g\" /etc/apache2/ports.conf; sed -i \"s/:80/:${PORT}/g\" /etc/apache2/sites-available/000-default.conf; apache2-foreground"]
