import crypto from "crypto";
import { db } from "../src/lib/db";
import { hashSecret } from "../src/lib/auth";

function newId() {
  return crypto.randomUUID();
}

function ensurePosition(name: string) {
  const existing = db
    .prepare(`SELECT id FROM positions WHERE name = ? LIMIT 1`)
    .get(name) as { id: string } | undefined;
  if (existing) return existing.id;

  const id = newId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO positions (id, name, createdAt, updatedAt)
     VALUES (?, ?, ?, ?)`
  ).run(id, name, now, now);
  return id;
}

async function ensureUser(opts: {
  login: string;
  password: string;
  role: "employee" | "admin" | "director";
  lastName: string;
  firstName: string;
  middleName?: string;
  positionId?: string | null;
}) {
  const existing = db
    .prepare(`SELECT id FROM users WHERE login = ? LIMIT 1`)
    .get(opts.login) as { id: string } | undefined;

  const now = Date.now();
  const id = existing?.id ?? newId();
  const passwordHash = await hashSecret(opts.password);

  db.prepare(
    `INSERT INTO users (id, login, passwordHash, lastName, firstName, middleName, role, positionId, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(login) DO UPDATE SET
       passwordHash = excluded.passwordHash,
       lastName = excluded.lastName,
       firstName = excluded.firstName,
       middleName = excluded.middleName,
       role = excluded.role,
       positionId = excluded.positionId,
       updatedAt = excluded.updatedAt`
  ).run(
    id,
    opts.login,
    passwordHash,
    opts.lastName,
    opts.firstName,
    opts.middleName?.trim() ? opts.middleName.trim() : null,
    opts.role,
    opts.positionId ?? null,
    now,
    now
  );

  return id;
}

function ensureQuickReply(text: string) {
  const existing = db
    .prepare(`SELECT id FROM quick_replies WHERE text = ? LIMIT 1`)
    .get(text) as { id: string } | undefined;
  if (existing) return existing.id;

  const id = newId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO quick_replies (id, text, createdAt, updatedAt)
     VALUES (?, ?, ?, ?)`
  ).run(id, text, now, now);
  return id;
}

async function main() {
  const createdOrExisting: Array<{ login: string; role: string; id: string }> = [];

  const posManager = ensurePosition("Менеджер");
  const posDesigner = ensurePosition("Дизайнер");
  const posPrinter = ensurePosition("Печатник");
  const posInstaller = ensurePosition("Монтажник");

  const adminId = await ensureUser({
    login: "admin",
    password: "admin",
    role: "admin",
    lastName: "Админ",
    firstName: "",
  });
  createdOrExisting.push({ login: "admin", role: "admin", id: adminId });

  const directorId = await ensureUser({
    login: "director",
    password: "director",
    role: "director",
    lastName: "Директор",
    firstName: "",
  });
  createdOrExisting.push({ login: "director", role: "director", id: directorId });

  const users = {
    manager1: await ensureUser({
      login: "manager1",
      password: "manager1",
      role: "employee",
      lastName: "Менеджер",
      firstName: "1",
      positionId: posManager,
    }),
    design1: await ensureUser({
      login: "design1",
      password: "design1",
      role: "employee",
      lastName: "Дизайнер",
      firstName: "1",
      positionId: posDesigner,
    }),
    print1: await ensureUser({
      login: "print1",
      password: "print1",
      role: "employee",
      lastName: "Печатник",
      firstName: "1",
      positionId: posPrinter,
    }),
    install1: await ensureUser({
      login: "install1",
      password: "install1",
      role: "employee",
      lastName: "Монтажник",
      firstName: "1",
      positionId: posInstaller,
    }),
    employee1: await ensureUser({
      login: "employee1",
      password: "employee1",
      role: "employee",
      lastName: "Сотрудник",
      firstName: "1",
      positionId: null,
    }),
  };

  createdOrExisting.push({ login: "manager1", role: "employee", id: users.manager1 });
  createdOrExisting.push({ login: "design1", role: "employee", id: users.design1 });
  createdOrExisting.push({ login: "print1", role: "employee", id: users.print1 });
  createdOrExisting.push({ login: "install1", role: "employee", id: users.install1 });
  createdOrExisting.push({ login: "employee1", role: "employee", id: users.employee1 });

  const qrIds = [
    ensureQuickReply("Сделано быстро"),
    ensureQuickReply("Отличная коммуникация"),
    ensureQuickReply("Нужно улучшить сроки"),
    ensureQuickReply("Были ошибки"),
    ensureQuickReply("Всё ок"),
  ];

  const now = Date.now();
  const insertFeedback = db.prepare(
    `INSERT OR IGNORE INTO feedback (id, requestNumber, authorUserId, targetUserId, score, comment, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertLink = db.prepare(
    `INSERT OR IGNORE INTO feedback_quick_replies (feedbackId, quickReplyId, createdAt)
     VALUES (?, ?, ?)`
  );

  const feedbackSamples = [
    {
      authorUserId: users.manager1,
      targetUserId: users.design1,
      requestNumber: "1001",
      score: 5,
      comment: "Отличная работа",
      quickReplyIds: [qrIds[0], qrIds[1]],
    },
    {
      authorUserId: users.design1,
      targetUserId: users.print1,
      requestNumber: "1001",
      score: 4,
      comment: "Нормально, но можно быстрее",
      quickReplyIds: [qrIds[2]],
    },
    {
      authorUserId: users.print1,
      targetUserId: users.install1,
      requestNumber: "1002",
      score: 2,
      comment: "Были проблемы",
      quickReplyIds: [qrIds[3]],
    },
  ];

  for (const f of feedbackSamples) {
    const id = newId();
    insertFeedback.run(
      id,
      f.requestNumber,
      f.authorUserId,
      f.targetUserId,
      f.score,
      f.comment,
      now,
      now
    );
    for (const qrId of f.quickReplyIds) {
      insertLink.run(id, qrId, now);
    }
  }

  console.log("Seed done. Logins:");
  for (const u of createdOrExisting) {
    console.log(`- ${u.login} (${u.role}) id=${u.id}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
