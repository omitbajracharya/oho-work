# OHO Work - Rails 8.1 API Backend

RESTful JSON API and ActionCable WebSocket server for **OHO Work**.

See the [root repository README](../README.md) for full architecture, live deployment links, demo credentials, and monorepo setup.

## Quick Commands

```bash
bundle install
bundle exec rails db:prepare
bundle exec rails db:seed
bundle exec rails server -p 3000
```

## API Documentation & Tests

- **OpenAPI / Swagger UI:** `http://localhost:3000/api-docs`
- **Health Check:** `http://localhost:3000/up`
- **WebSocket Endpoint:** `ws://localhost:3000/cable?token=<JWT>`
- **Run RSpec & Regenerate Swagger:** `bundle exec rake rswag:specs:swaggerize`
