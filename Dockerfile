FROM nginx:alpine

LABEL maintainer="CampusBite Team" \
      app="smart-canteen-ordering" \
      version="1.0.0"

# Remove default nginx static content and copy app assets
RUN rm -rf /usr/share/nginx/html/*
COPY index.html /usr/share/nginx/html/index.html
COPY css/ /usr/share/nginx/html/css/
COPY js/ /usr/share/nginx/html/js/

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
