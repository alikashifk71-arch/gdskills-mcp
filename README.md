# gdskills-mcp

[![GDSkills MCP server](https://mcprush.com/badge/gdskills-mcp/card.svg)](https://mcprush.com/to/gdskills-mcp?ref=badge)

Public MCP server for GDSkills (gdskills.pk) — search and browse courses via the Model Context Protocol.
Registry name: io.github.alikashifk71-arch/gdskills-mcp

## Tools (read-only, no API key)

- search_courses: search or list public courses
- get_course: get a course by id or slug
- search_content: search public posts and pages
- get_site_info: public site information

Data comes from the public WordPress REST API at https://gdskills.pk/wp-json/

## Run with Docker

    docker run -i --rm ghcr.io/alikashifk71-arch/gdskills-mcp:1.0.0

## Run locally

Requires Node.js 18 or newer. No dependencies.

    node index.js

## MCP client config

    {
      "mcpServers": {
        "gdskills": {
          "command": "docker",
          "args": ["run", "-i", "--rm", "ghcr.io/alikashifk71-arch/gdskills-mcp:1.0.0"]
        }
      }
    }

## License

MIT
