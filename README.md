# Pak Lawfirm DB Website

This project is a six-table law firm website connected to MySQL through a small Express backend.

## Setup

1. Open MySQL Workbench.
2. Run `schema.sql` to create and seed `pak_lawfirm_db`.
3. Install Node.js if it is not already installed.
4. In this folder, run:

```powershell
npm install
```

5. Create a `.env` file from `.env.example` and set your MySQL password:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=pak_lawfirm_db
PORT=3000
```

6. Start the website:

```powershell
npm start
```

7. Open:

```text
http://localhost:3000
```

## API

- `GET /api/bootstrap` loads expertises, users, clients, cases, case diary, and finances.
- `POST /api/cases` inserts a new case and automatically assigns a lawyer by expertise.
- `GET /api/health` checks whether the backend can reach MySQL.
