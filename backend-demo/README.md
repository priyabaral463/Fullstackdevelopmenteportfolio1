# backend-demo: Express + SQLite notes API

This is the back end for the **Full Stack** page of the ePortfolio. It serves the portfolio pages and a small REST API that stores notes in a local SQLite database (`notes.db`).

## Run it

1. Install [Node.js](https://nodejs.org) (LTS).
2. Open a terminal in this `backend-demo` folder.
3. Run `npm install`, then `npm start`.
4. Open <http://localhost:3000/fullstack.html>.

The page shows **Live API mode** when it can reach the server. If you open `fullstack.html` directly as a file instead, it switches to a clearly labelled local demo mode that uses `localStorage`.

## API

| Method | Endpoint | Purpose | Success | Errors |
|---|---|---|---|---|
| GET | `/api/health` | Lets the page detect the server | 200 `{ "status": "ok" }` | |
| GET | `/api/notes` | Read all notes | 200 `{ "data": [...] }` | 500 |
| POST | `/api/notes` | Create a note | 201 `{ "data": { "id", "text" } }` | 400 if the text is blank or over 500 characters |
| PUT | `/api/notes/:id` | Update a note | 200 `{ "data": { "id", "text" } }` | 400, 404 |
| DELETE | `/api/notes/:id` | Delete a note | 200 `{ "data": { "id" } }` | 404 |

The server validates every request again, even though the page already checks the input, because anyone can send a request without using the page. All SQL uses `?` placeholders (parameterised queries) to prevent SQL injection.

## Sample requests

```bash
# list notes
curl http://localhost:3000/api/notes

# create a note -> 201 Created
curl -X POST http://localhost:3000/api/notes \
     -H "Content-Type: application/json" \
     -d '{"text":"Buy milk"}'

# blank text -> 400 Bad Request
curl -X POST http://localhost:3000/api/notes \
     -H "Content-Type: application/json" \
     -d '{"text":"   "}'

# update note 1 -> 200 OK
curl -X PUT http://localhost:3000/api/notes/1 \
     -H "Content-Type: application/json" \
     -d '{"text":"Buy oat milk"}'

# delete note 1 -> 200 OK, then again -> 404 Not Found
curl -X DELETE http://localhost:3000/api/notes/1
```

## Files

- `server.js`: the Express app and SQL statements
- `package.json`: dependencies (`express`, `sqlite3`) and the `npm start` script
- `notes.db`: created automatically on first start (not committed to Git)
