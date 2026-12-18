/*
 * Notes API for the Full Stack page of the ePortfolio.
 *
 *   Front end  : the portfolio pages (served from the folder above this one)
 *   Back end   : this Express server
 *   Database   : notes.db, a local SQLite file
 *
 * Run:  npm install   then   npm start
 * Open: http://localhost:3000/fullstack.html
 */
const path = require("path");
const express = require("express");
const sqlite3 = require("sqlite3");

const PORT = process.env.PORT || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, "notes.db");
const MAX_LENGTH = 500;

const app = express();
const db = new sqlite3.Database(DB_FILE);

// Create the table the first time the server starts.
db.run(`CREATE TABLE IF NOT EXISTS notes (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  text VARCHAR(500) NOT NULL
)`);

app.use(express.json({ limit: "10kb" }));

// Serve the portfolio itself, so the page and the API share one origin.
app.use(express.static(path.join(__dirname, "..")));

// Never trust the browser: validate the text again on the server.
function validText(body) {
  if (!body || typeof body.text !== "string") return null;
  const text = body.text.trim();
  if (text.length < 1 || text.length > MAX_LENGTH) return null;
  return text;
}
function validId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}
const invalidText = { error: "Text must contain 1–" + MAX_LENGTH + " characters." };

// The page calls this to decide between live API mode and local demo mode.
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// GET /api/notes -> 200 and every note
app.get("/api/notes", (req, res) => {
  db.all("SELECT id, text FROM notes ORDER BY id", (err, rows) => {
    if (err) return res.status(500).json({ error: "Database error" });
    res.json({ data: rows });
  });
});

// POST /api/notes -> 201 and the new note, or 400 if the text is invalid
app.post("/api/notes", (req, res) => {
  const text = validText(req.body);
  if (text === null) return res.status(400).json(invalidText);
  // "?" placeholders keep the SQL parameterised, which prevents SQL injection
  db.run("INSERT INTO notes (text) VALUES (?)", [text], function (err) {
    if (err) return res.status(500).json({ error: "Database error" });
    res.status(201).json({ data: { id: this.lastID, text: text } });
  });
});

// PUT /api/notes/:id -> 200 and the updated note, 400 or 404
app.put("/api/notes/:id", (req, res) => {
  const id = validId(req.params.id);
  if (id === null) return res.status(404).json({ error: "Note not found." });
  const text = validText(req.body);
  if (text === null) return res.status(400).json(invalidText);
  db.run("UPDATE notes SET text = ? WHERE id = ?", [text, id], function (err) {
    if (err) return res.status(500).json({ error: "Database error" });
    if (this.changes === 0) return res.status(404).json({ error: "Note not found." });
    res.json({ data: { id: id, text: text } });
  });
});

// DELETE /api/notes/:id -> 200, or 404 if the note does not exist
app.delete("/api/notes/:id", (req, res) => {
  const id = validId(req.params.id);
  if (id === null) return res.status(404).json({ error: "Note not found." });
  db.run("DELETE FROM notes WHERE id = ?", [id], function (err) {
    if (err) return res.status(500).json({ error: "Database error" });
    if (this.changes === 0) return res.status(404).json({ error: "Note not found." });
    res.json({ data: { id: id } });
  });
});

// Unknown API routes and malformed JSON get JSON errors, not HTML pages.
app.use("/api", (req, res) => res.status(404).json({ error: "Endpoint not found." }));
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Body must be valid JSON." });
  res.status(500).json({ error: "Server error" });
});

app.listen(PORT, () => {
  console.log("Notes API running at http://localhost:" + PORT + "/fullstack.html");
});
