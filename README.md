# Bölüşelim

Shared expense tracker for housemates, trips and events. Group members add what they paid, the app splits each expense fairly (exact to the kuruş) and calculates the fewest bank transfers needed to settle up.

Web Programming – Fall 2026 · Final Project · Talha Yılmaz (230408032)

> Work in progress — this README grows with the project.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 18 + Vite, React Router, Context API, Zustand, Recharts |
| Back end | Node.js (LTS) + Express 5 (ES modules) |
| Database | PostgreSQL (Docker Compose), `pg` |
| Auth | bcrypt, JWT in an httpOnly cookie, Google Identity Services |

## Project structure

```
boluselim/
├─ server/   Express REST API
└─ client/   React single-page app
```
