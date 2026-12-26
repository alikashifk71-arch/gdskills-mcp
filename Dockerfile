FROM node:20-alpine
WORKDIR /app
COPY package.json index.js ./
LABEL io.modelcontextprotocol.server.name="io.github.alikashifk71-arch/gdskills-mcp"
LABEL org.opencontainers.image.source="https://github.com/alikashifk71-arch/gdskills-mcp"
ENTRYPOINT ["node", "index.js"]
