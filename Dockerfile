FROM node:20-alpine
 
RUN apk add --no-cache git
 
WORKDIR /app
 
COPY server.js .
COPY index.html .
COPY style.css .
 
EXPOSE 3000
 
CMD ["node", "server.js"]
 