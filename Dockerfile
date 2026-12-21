# Прототип — статика без сборки: образ просто упаковывает файлы и отдаёт их через nginx.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/index.html /usr/share/nginx/html/index.html
COPY frontend/css/    /usr/share/nginx/html/css/
COPY frontend/js/     /usr/share/nginx/html/js/
COPY frontend/data/   /usr/share/nginx/html/data/
COPY frontend/assets/ /usr/share/nginx/html/assets/

EXPOSE 80