import crypto from "crypto";
import { db } from "../src/lib/db";
import { hashSecret } from "../src/lib/auth";

function newId() {
  return crypto.randomUUID();
}

function pick<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function chance(p: number) {
  return Math.random() < p;
}

function hasArg(name: string) {
  return process.argv.includes(name);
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
    await hashSecret(opts.password),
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

function ensureQuickReply(text: string, sentiment: "any" | "positive" | "negative" = "any") {
  const existing = db
    .prepare(`SELECT id FROM quick_replies WHERE text = ? LIMIT 1`)
    .get(text) as { id: string } | undefined;
  if (existing) return existing.id;

  const id = newId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO quick_replies (id, text, sentiment, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, text, sentiment, now, now);
  return id;
}

function genComment(score: number) {
  const good = [
    "Всё прошло быстро и без лишних согласований.",
    "Отлично сработали, приятно было работать.",
    "Супер, всё чётко и по делу.",
    "Быстро решили все вопросы.",
  ];
  const ok = [
    "В целом нормально, но можно быстрее отвечать.",
    "Работа сделана, но по срокам было плотновато.",
    "Нормально, но хотелось бы меньше уточнений.",
    "В целом ок, но в конце пришлось поджиматься.",
  ];
  const bad = [
    "Сроки сорвали, пришлось переделывать план.",
    "Много хаоса в коммуникации, тяжело было двигаться.",
    "Слишком много переделок, потратили лишнее время.",
    "В итоге сделали, но очень напряжённо.",
  ];
  if (score >= 5) return chance(0.6) ? pick(good) : "";
  if (score >= 3) return chance(0.55) ? pick(ok) : "";
  return chance(0.7) ? pick(bad) : "";
}

async function main() {
  const recent = hasArg("--recent") || hasArg("--2w") || hasArg("--last2weeks");

  const positions = [
    { key: "manager", name: "Менеджер" },
    { key: "design", name: "Дизайнер" },
    { key: "print", name: "Печатник" },
    { key: "install", name: "Монтажник" },
    { key: "other", name: "Сотрудник" },
  ] as const;

  const positionIds = new Map<string, string>();
  for (const p of positions) positionIds.set(p.key, ensurePosition(p.name));

  await ensureUser({
    login: "admin",
    password: "admin",
    role: "admin",
    lastName: "Админ",
    firstName: "",
  });

  await ensureUser({
    login: "employee",
    password: "employee",
    role: "employee",
    lastName: "Сотрудник",
    firstName: "",
  });

  // Ensure director exists
  await ensureUser({
    login: "director",
    password: "director",
    role: "director",
    lastName: "Директор",
    firstName: "",
  });

  const quickReplyIds = [
    ensureQuickReply("Сделано быстро", "positive"),
    ensureQuickReply("Отличная коммуникация", "positive"),
    ensureQuickReply("Всё ок", "any"),
    ensureQuickReply("Нужно улучшить сроки", "negative"),
    ensureQuickReply("Были ошибки", "negative"),
  ];

  const firstNamesByPos: Record<string, string[]> = {
    manager: ["Илья", "Алина", "Олег", "Мария", "Денис", "Наталья"],
    design: ["Саша", "Ксения", "Влад", "Полина", "Даша", "Артур"],
    print: ["Павел", "Роман", "Лена", "Тимур", "Сергей", "Игорь"],
    install: ["Антон", "Максим", "Женя", "Руслан", "Степан", "Виктор"],
    other: ["Алексей", "Юлия", "Гриша", "Вера", "Семен", "Арина"],
  };
  const lastNames = [
    "Иванов",
    "Петров",
    "Сидоров",
    "Кузнецов",
    "Смирнова",
    "Попова",
    "Васильев",
    "Морозов",
    "Соловьёв",
    "Новикова",
  ];

  // Remove previous demo users and feedback
  const demoUserIds = db
    .prepare(`SELECT id FROM users WHERE login LIKE 'demo_%'`)
    .all() as Array<{ id: string }>;
  const demoUserIdList = demoUserIds.map((r) => r.id);

  db.exec("BEGIN");
  try {
    if (demoUserIdList.length) {
      // delete feedback authored by or targeted at demo users
      db.prepare(
        `DELETE FROM feedback
         WHERE authorUserId IN (${demoUserIdList.map(() => "?").join(",")})
            OR targetUserId IN (${demoUserIdList.map(() => "?").join(",")})`
      ).run(...demoUserIdList, ...demoUserIdList);

      db.prepare(`DELETE FROM users WHERE login LIKE 'demo_%'`).run();
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  const demoUsers: Array<{ id: string; positionKey: string; login: string }> = [];

  for (const p of positions) {
    for (let i = 1; i <= 10; i++) {
      const firstName = pick(firstNamesByPos[p.key]);
      const lastName = pick(lastNames);
      const login = `demo_${p.key}_${String(i).padStart(2, "0")}`;
      const id = await ensureUser({
        login,
        password: login,
        role: "employee",
        lastName,
        firstName,
        positionId: positionIds.get(p.key) ?? null,
      });
      demoUsers.push({ id, positionKey: p.key, login });
    }
  }

  const insertFeedback = db.prepare(
    `INSERT OR IGNORE INTO feedback (id, requestNumber, authorUserId, targetUserId, score, comment, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertLink = db.prepare(
    `INSERT OR IGNORE INTO feedback_quick_replies (feedbackId, quickReplyId, createdAt)
     VALUES (?, ?, ?)`
  );

  const now = Date.now();
  const feedbackCount = recent ? 120 : 600;
  const startReq = recent ? 2000 : 1000;
  const reqRange = recent ? 60 : 300;

  db.exec("BEGIN");
  try {
    const directorIdRow = db
      .prepare(`SELECT id FROM users WHERE login = 'director' LIMIT 1`)
      .get() as { id: string } | undefined;
    const directorId = directorIdRow?.id ?? null;

    const showcaseTargets = demoUsers.slice(0, 6);

    if (directorId && showcaseTargets.length) {
      const showcaseNow = now - 2 * 24 * 60 * 60 * 1000;
      const inserts: Array<{
        requestNumber: string;
        targetId: string;
        score: number;
        comment: string;
        quickReplyTexts: string[];
      }> = [
        {
          requestNumber: "DEMO-SHOWCASE-001",
          targetId: showcaseTargets[0].id,
          score: 5,
          comment: "Сильная работа: быстро, аккуратно, без лишних вопросов. Так держать!",
          quickReplyTexts: ["Сделано быстро", "Отличная коммуникация", "Всё ок"],
        },
        {
          requestNumber: "DEMO-SHOWCASE-002",
          targetId: showcaseTargets[1].id,
          score: 4,
          comment: "Хорошо, но в следующий раз стоит заранее согласовать детали макета.",
          quickReplyTexts: ["Всё ок", "Отличная коммуникация"],
        },
        {
          requestNumber: "DEMO-SHOWCASE-003",
          targetId: showcaseTargets[2].id,
          score: 1,
          comment: "Критично: сроки сорваны, несколько ошибок, пришлось переделывать.",
          quickReplyTexts: ["Нужно улучшить сроки", "Были ошибки"],
        },
      ];

      for (const it of inserts) {
        const feedbackId = newId();
        insertFeedback.run(
          feedbackId,
          it.requestNumber,
          directorId,
          it.targetId,
          it.score,
          it.comment,
          showcaseNow,
          showcaseNow
        );
        for (const t of it.quickReplyTexts) {
          const qrId = ensureQuickReply(t);
          insertLink.run(feedbackId, qrId, showcaseNow);
        }
      }
    }

    for (let i = 0; i < feedbackCount; i++) {
      const author = pick(demoUsers);
      let target = pick(demoUsers);
      let guard = 0;
      while (target.id === author.id && guard++ < 5) target = pick(demoUsers);

      const requestNumber = `DEMO-${startReq + randInt(0, reqRange)}`;
      const score = randInt(1, 5);
      const comment = genComment(score) || null;
      const createdAt = now - randInt(0, recent ? 13 : 120) * 24 * 60 * 60 * 1000;
      const updatedAt = createdAt;

      const feedbackId = newId();
      insertFeedback.run(
        feedbackId,
        requestNumber,
        author.id,
        target.id,
        score,
        comment,
        createdAt,
        updatedAt
      );

      if (chance(0.55)) {
        const n = randInt(1, 3);
        const used = new Set<string>();
        for (let k = 0; k < n; k++) {
          const qrId = pick(quickReplyIds);
          if (used.has(qrId)) continue;
          used.add(qrId);
          insertLink.run(feedbackId, qrId, createdAt);
        }
      }
    }

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  console.log("Demo seed done.");
  console.log(
    recent
      ? "Generated recent demo feedback for last 2 weeks. Logins: director/director, plus demo_* accounts (password=login)"
      : "Logins: director/director, plus demo_* accounts (password=login)"
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
