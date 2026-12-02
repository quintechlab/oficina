# Avis en el celular: sirve la app web (movil/) y los módulos del widget que importa (widget/src/).
# No usa variables de entorno: los tokens se pegan en el celular y las rutas de GitHub son fijas.
# En Easypanel: Build Path "/", Dockerfile "despliegue/movil/Dockerfile", puerto 80.
FROM nginx:stable-alpine
# Sin la página de bienvenida de nginx: la raíz redirige a /movil/
RUN rm -f /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html
COPY despliegue/movil/nginx.conf /etc/nginx/conf.d/default.conf
COPY movil /usr/share/nginx/html/movil
COPY widget/src /usr/share/nginx/html/widget/src
