# Web Technologies Projects — Online Bookstore API & Event Horizon

This academic repository contains two distinct Web Technologies exercises: a Node.js bookstore API and an event management interface. They are documented separately because the current event frontend does not call the bookstore API.

## 1. Online Bookstore API

The Node.js package identifies this component as an online bookstore management REST API for CS224 Assignment 02. Its dependencies include Express, MongoDB, Mongoose and dotenv.

| File | Purpose |
| --- | --- |
| `package.json`, `package-lock.json` | Project metadata, locked dependencies and scripts |
| `server.js` | Node.js server entry point |
| `Book.js`, `books.js` | Book-related application files |
| `logger.js` | Logging module |

### Local setup

Install Node.js and npm. From the repository root:

```bash
npm ci
```

Before starting the backend, configure a local test database using the variables in `.env.example`. Copy the example to your own local `.env`, set `MONGO_URI` to your database connection URI, and optionally set `PORT`. Use a fresh least-privileged development database user. Never commit a populated environment file. If a connection URI has been exposed, revoke or rotate its credentials with the database provider before use and replace the old URI only in local or hosting-provider secret settings. The package defines these commands:

```bash
npm start
npm run dev
```

The second runs with Nodemon for development. The API uses the existing MongoDB Book schema (title, author, genre, price, publishedDate, inStock, and timestamps).

`GET /api/books` and `GET /api/books/:id` are read-only. POST, PUT and DELETE are disabled unless a separate strong `BOOKSTORE_ADMIN_TOKEN` is configured on the server; authorized administrators send it in an `Authorization: Bearer …` header from a trusted server-side client. Never embed it in browser code or share it in logs. Use only synthetic book data for a public demonstration.

Run database-free validation and mocked route tests with `node --test bookstore.test.js`. Full integration with a fresh database still needs verification. Before exposing a live service, configure hosting rate limits, rotate any exposed DB credentials, and ensure no populated environment files are tracked. The separate Event Horizon frontend does not use this API.

## 2. Event Horizon — Event Management

The standalone HTML/CSS/JavaScript interface supports adding events, searching by name or date, displaying event cards and deleting events.

- `index.html`: event form, search input and list
- `style.css`: page styling and component layouts
- `script.js`: client-side event interactions

Open `index.html` in a browser to explore the interface. It currently has no verified connection to the bookstore API; do not assume events are stored in the database.

## Project status and safe development

These are educational exercises, not a production-ready combined service. Keep local environment settings, database credentials, and other private data out of version control. Use a private test database and synthetic data. Confirm that both components run independently before deployment or changing project structure.

Original coursework files remain intact.
