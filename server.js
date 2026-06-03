require("dotenv").config();

const crypto = require("crypto");
const path = require("path");
const express = require("express");
const mysql = require("mysql2/promise");

const app = express();
const port = Number(process.env.PORT || 3000);

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "pak_lawfirm_db",
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10
});

const categoryExpertise = {
  Criminal: "Criminal Defense",
  Civil: "Civil & Property Law",
  Corporate: "Corporate & Taxation",
  Tax: "Corporate & Taxation",
  Constitutional: "Corporate & Taxation",
  Family: "Family Law"
};

const staffContactUpdates = [
  ["senior_partner", "senior.partner@gmail.com", "0300-1112233", "senior123"],
  ["associate_1", "saleh.bukhari@gmail.com", "0321-2223344", "saleh123"],
  ["munshi_clerk", "hussain.clerk@gmail.com", "0333-3334455", "munshi123"],
  ["associate_tax", "ayesha.tax@gmail.com", "0345-4445566", "ayesha123"],
  ["family_lawyer", "mariam.family@gmail.com", "0301-5556677", "mariam123"]
];

const lawyerSessions = new Map();

const courtDefaults = {
  "Supreme Court of Pakistan": ["Courtroom No. 1", "Registrar Bench"],
  "Lahore High Court": ["Courtroom No. 2", "Duty Judge Lahore High Court"],
  "Sindh High Court": ["Courtroom No. 4", "Duty Judge Sindh High Court"],
  "Peshawar High Court": ["Courtroom No. 3", "Duty Judge Peshawar High Court"],
  "Balochistan High Court": ["Courtroom No. 5", "Duty Judge Balochistan High Court"],
  "Islamabad High Court": ["Courtroom No. 6", "Duty Judge Islamabad High Court"],
  "District & Sessions Court": ["Room 14, Sessions Court", "District Judge"],
  "Civil Court": ["Civil Court Room 3", "Civil Judge"],
  "Banking Court": ["Banking Court Room 1", "Banking Court Judge"],
  "NAB Tribunal": ["Tribunal Room 2", "Accountability Court Judge"],
  "Anti-Terrorism Court": ["ATC Room 1", "ATC Judge"],
  "Family Court": ["Family Court Room 2", "Family Judge"]
};

const retainerByCategory = {
  Criminal: 150000,
  Civil: 80000,
  Corporate: 120000,
  Tax: 100000,
  Constitutional: 180000,
  Family: 50000
};

const courtFeeMultiplier = {
  "Supreme Court of Pakistan": 1.5,
  "Lahore High Court": 1.25,
  "Sindh High Court": 1.25,
  "Peshawar High Court": 1.25,
  "Balochistan High Court": 1.25,
  "Islamabad High Court": 1.25,
  "District & Sessions Court": 1,
  "Civil Court": 0.85,
  "Banking Court": 1.1,
  "NAB Tribunal": 1.35,
  "Anti-Terrorism Court": 1.4,
  "Family Court": 0.8
};

app.use(express.json());
app.use(express.static(__dirname));

function camelCaseRows(rows) {
  return rows.map(row => ({
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    role: row.role,
    expertiseId: row.expertise_id,
    status: row.status,
    title: row.title,
    description: row.description,
    clientId: row.client_id,
    caseId: row.case_id,
    caseNumber: row.case_number,
    caseYear: row.case_year,
    caseTitle: row.case_title,
    courtTier: row.court_tier,
    caseCategory: row.case_category,
    benchType: row.bench_type,
    opposingParty: row.opposing_party,
    opposingCounsel: row.opposing_counsel,
    stage: row.stage,
    assignedLawyerId: row.assigned_lawyer_id,
    cnic: row.cnic,
    phone: row.phone,
    address: row.address,
    profession: row.profession,
    hearingDate: row.hearing_date,
    hearingTime: row.hearing_time,
    judgeName: row.judge_name,
    courtRoom: row.court_room,
    fixedFor: row.fixed_for,
    interimOrder: row.interim_order,
    attendanceStatus: row.attendance_status,
    transactionType: row.transaction_type,
    amount: row.amount,
    paymentStatus: row.payment_status,
    transactionDate: row.transaction_date,
    createdAt: row.created_at
  }));
}

async function selectAll(tableName, orderBy = "id") {
  const [rows] = await pool.query(`SELECT * FROM \`${tableName}\` ORDER BY \`${orderBy}\``);
  return camelCaseRows(rows);
}

async function ensureDatabaseShape() {
  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'phone'`,
    [process.env.DB_NAME || "pak_lawfirm_db"]
  );

  if (columns.length === 0) {
    await pool.query("ALTER TABLE `users` ADD COLUMN `phone` VARCHAR(15) NULL AFTER `email`");
  }

  await Promise.all(staffContactUpdates.map(([username, email, phone, password]) =>
    pool.execute(
      "UPDATE `users` SET `email` = ?, `phone` = ?, `password` = ? WHERE `username` = ?",
      [email, phone, password, username]
    )
  ));

  await backfillOperationalRecords();
}

function sessionLawyerId(token) {
  return lawyerSessions.get(token);
}

async function requireLawyerToken(token) {
  const lawyerId = sessionLawyerId(token);
  if (!lawyerId) {
    const error = new Error("Please sign in again.");
    error.statusCode = 401;
    throw error;
  }
  return lawyerId;
}

function fixedForFromStage(stage = "") {
  const normalized = stage.toLowerCase();
  if (normalized.includes("written")) return "Written Statement";
  if (normalized.includes("issue")) return "Frame of Issues";
  if (normalized.includes("evidence")) return "Evidence";
  if (normalized.includes("argument")) return "Arguments";
  if (normalized.includes("judgment")) return "Final Judgment";
  if (normalized.includes("interim")) return "Interim Order";
  return "Initial Hearing";
}

function hearingOffsetByCategory(category) {
  if (category === "Criminal") return 3;
  if (category === "Family") return 5;
  if (category === "Constitutional") return 7;
  return 10;
}

function estimateRetainer(category, courtTier) {
  const baseAmount = retainerByCategory[category] || 75000;
  const multiplier = courtFeeMultiplier[courtTier] || 1;
  return Math.round(baseAmount * multiplier);
}

async function createOperationalRecordsForCase(connection, caseRecord) {
  const [courtRoom, judgeName] = courtDefaults[caseRecord.courtTier] || ["Courtroom Pending", "Duty Judge"];
  const fixedFor = fixedForFromStage(caseRecord.stage);
  const hearingOffset = hearingOffsetByCategory(caseRecord.caseCategory);
  const retainerAmount = estimateRetainer(caseRecord.caseCategory, caseRecord.courtTier);

  await connection.execute(
    `INSERT INTO case_diary
      (case_id, hearing_date, hearing_time, judge_name, court_room, fixed_for, interim_order, attendance_status)
     SELECT ?, DATE_ADD(CURDATE(), INTERVAL ${hearingOffset} DAY), '09:00:00', ?, ?, ?, ?, 'Adjourned'
     WHERE NOT EXISTS (SELECT 1 FROM case_diary WHERE case_id = ?)`,
    [
      caseRecord.id,
      judgeName,
      courtRoom,
      fixedFor,
      `Fresh case entered. First ${fixedFor.toLowerCase()} date generated for ${caseRecord.courtTier}.`,
      caseRecord.id
    ]
  );

  await connection.execute(
    `INSERT INTO finances
      (case_id, transaction_type, amount, description, payment_status, transaction_date)
     SELECT ?, 'Retainer Fee', ?, ?, 'Unpaid', CURDATE()
     WHERE NOT EXISTS (SELECT 1 FROM finances WHERE case_id = ?)`,
    [
      caseRecord.id,
      retainerAmount,
      `Opening retainer generated for ${caseRecord.caseCategory} case intake`,
      caseRecord.id
    ]
  );
}

async function backfillOperationalRecords() {
  const [casesWithoutDiary] = await pool.query(
    `SELECT cases.id, cases.court_tier AS courtTier, cases.case_category AS caseCategory, cases.stage
     FROM cases
     LEFT JOIN case_diary ON case_diary.case_id = cases.id
     WHERE case_diary.id IS NULL`
  );

  const [casesWithoutFinance] = await pool.query(
    `SELECT cases.id, cases.court_tier AS courtTier, cases.case_category AS caseCategory, cases.stage
     FROM cases
     LEFT JOIN finances ON finances.case_id = cases.id
     WHERE finances.id IS NULL`
  );

  const missingRecords = new Map();
  [...casesWithoutDiary, ...casesWithoutFinance].forEach(caseRecord => {
    missingRecords.set(caseRecord.id, caseRecord);
  });

  for (const caseRecord of missingRecords.values()) {
    await createOperationalRecordsForCase(pool, caseRecord);
  }
}

app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, database: process.env.DB_NAME || "pak_lawfirm_db" });
});

app.get("/api/bootstrap", async (req, res, next) => {
  try {
    const [expertises, users, clients, cases, caseDiary, finances] = await Promise.all([
      selectAll("expertises"),
      selectAll("users"),
      selectAll("clients"),
      selectAll("cases"),
      selectAll("case_diary", "hearing_date"),
      selectAll("finances", "transaction_date")
    ]);

    res.json({ expertises, users, clients, cases, caseDiary, finances });
  } catch (error) {
    next(error);
  }
});

app.post("/api/lawyer-login", async (req, res, next) => {
  const lawyerId = Number(req.body.lawyerId);
  const password = req.body.password;

  if (!lawyerId || !password) {
    return res.status(400).json({ message: "Select a lawyer and enter the password." });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT id, full_name, role, expertise_id, status
       FROM users
       WHERE id = ? AND password = ? AND role <> 'Munshi' AND status = 'Active'`,
      [lawyerId, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Invalid lawyer password." });
    }

    const token = crypto.randomUUID();
    lawyerSessions.set(token, rows[0].id);

    res.json({
      token,
      lawyer: {
        id: rows[0].id,
        fullName: rows[0].full_name,
        role: rows[0].role,
        expertiseId: rows[0].expertise_id
      }
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/cases", async (req, res, next) => {
  const {
    clientId,
    caseNumber,
    caseYear,
    caseTitle,
    courtTier,
    caseCategory,
    opposingParty,
    stage
  } = req.body;

  if (!clientId || !caseNumber || !caseYear || !caseTitle || !courtTier || !caseCategory || !opposingParty) {
    return res.status(400).json({ message: "Please fill all required case fields." });
  }

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const expertiseTitle = categoryExpertise[caseCategory];
    const [lawyers] = await connection.execute(
      `SELECT users.id
       FROM users
       INNER JOIN expertises ON expertises.id = users.expertise_id
       WHERE users.status = 'Active' AND expertises.title = ?
       ORDER BY FIELD(users.role, 'Senior Partner', 'Associate', 'Munshi'), users.id
       LIMIT 1`,
      [expertiseTitle]
    );

    const assignedLawyerId = lawyers[0]?.id || null;
    const [result] = await connection.execute(
      `INSERT INTO cases
        (client_id, case_number, case_year, case_title, court_tier, case_category, bench_type,
         opposing_party, opposing_counsel, stage, status, assigned_lawyer_id)
       VALUES (?, ?, ?, ?, ?, ?, 'Single Bench', ?, NULL, ?, 'Active', ?)`,
      [clientId, caseNumber, caseYear, caseTitle, courtTier, caseCategory, opposingParty, stage || "Writ Petition / Initial Filing", assignedLawyerId]
    );

    await createOperationalRecordsForCase(connection, {
      id: result.insertId,
      courtTier,
      caseCategory,
      stage: stage || "Writ Petition / Initial Filing"
    });

    await connection.commit();
    res.status(201).json({ id: result.insertId, assignedLawyerId });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "A case with this number, year, and court tier already exists." });
    }
    next(error);
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

app.post("/api/clients", async (req, res, next) => {
  const {
    firstName,
    lastName,
    cnic,
    phone,
    email,
    address,
    profession
  } = req.body;

  if (!firstName || !lastName || !cnic || !phone || !address) {
    return res.status(400).json({ message: "Please fill first name, last name, CNIC, phone, and address." });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO clients
        (first_name, last_name, cnic, phone, email, address, profession)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [firstName, lastName, cnic, phone, email || null, address, profession || null]
    );

    res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "A client with this CNIC already exists." });
    }
    next(error);
  }
});

app.patch("/api/finances/:id/status", async (req, res, next) => {
  const financeId = Number(req.params.id);
  const token = req.body.token;
  const paymentStatus = req.body.paymentStatus;

  if (!financeId || !token || !paymentStatus) {
    return res.status(400).json({ message: "Finance record, lawyer login, and payment status are required." });
  }

  if (!["Paid", "Partially Paid"].includes(paymentStatus)) {
    return res.status(400).json({ message: "Payment status must be Paid or Partially Paid." });
  }

  try {
    const lawyerId = await requireLawyerToken(token);
    const [records] = await pool.execute(
      `SELECT finances.id, finances.payment_status, cases.assigned_lawyer_id
       FROM finances
       INNER JOIN cases ON cases.id = finances.case_id
       WHERE finances.id = ?`,
      [financeId]
    );

    if (records.length === 0) {
      return res.status(404).json({ message: "Payment record not found." });
    }

    if (Number(records[0].assigned_lawyer_id) !== lawyerId) {
      return res.status(403).json({ message: "You can only update payments for your own assigned cases." });
    }

    await pool.execute(
      "UPDATE finances SET payment_status = ?, transaction_date = CURDATE() WHERE id = ?",
      [paymentStatus, financeId]
    );

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/case-diary/:id/hearing-date", async (req, res, next) => {
  const diaryId = Number(req.params.id);
  const token = req.body.token;
  const hearingDate = req.body.hearingDate;

  if (!diaryId || !token || !hearingDate) {
    return res.status(400).json({ message: "Hearing record, lawyer login, and new date are required." });
  }

  try {
    const lawyerId = await requireLawyerToken(token);
    const [records] = await pool.execute(
      `SELECT case_diary.id, cases.assigned_lawyer_id
       FROM case_diary
       INNER JOIN cases ON cases.id = case_diary.case_id
       WHERE case_diary.id = ?`,
      [diaryId]
    );

    if (records.length === 0) {
      return res.status(404).json({ message: "Hearing record not found." });
    }

    if (Number(records[0].assigned_lawyer_id) !== Number(lawyerId)) {
      return res.status(403).json({ message: "You can only change hearing dates for your own assigned cases." });
    }

    await pool.execute(
      `UPDATE case_diary
       SET hearing_date = ?, attendance_status = 'Adjourned',
           interim_order = CONCAT(COALESCE(interim_order, ''), '\nHearing date updated by assigned lawyer.')
       WHERE id = ?`,
      [hearingDate, diaryId]
    );

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.statusCode || 500).json({
    message: error.statusCode ? error.message : "Server/database error. Check MySQL is running and your .env credentials are correct."
  });
});

ensureDatabaseShape()
  .then(() => {
    app.listen(port, () => {
      console.log(`Pak Lawfirm DB running at http://localhost:${port}`);
    });
  })
  .catch(error => {
    console.error("Database setup failed:", error);
    process.exit(1);
  });
