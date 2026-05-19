import crypto from "crypto";
import { db } from "../src/lib/db";

function newId() {
  return crypto.randomUUID();
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickMany<T>(arr: T[], min: number, max: number) {
  const n = Math.min(arr.length, randInt(min, max));
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n; i++) {
    const idx = randInt(0, copy.length - 1);
    out.push(copy[idx]);
    copy.splice(idx, 1);
  }
  return out;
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

function ensureCategory(name: string) {
  const existing = db
    .prepare(`SELECT id FROM board_categories WHERE name = ? LIMIT 1`)
    .get(name) as { id: string } | undefined;
  if (existing) return existing.id;

  const id = newId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO board_categories (id, name, createdAt, updatedAt)
     VALUES (?, ?, ?, ?)`
  ).run(id, name, now, now);
  return id;
}

function ensureAuthorUserId() {
  const director = db.prepare(`SELECT id FROM users WHERE role = 'director' LIMIT 1`).get() as { id: string } | undefined;
  if (director?.id) return director.id;

  const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get() as { id: string } | undefined;
  if (admin?.id) return admin.id;

  const any = db.prepare(`SELECT id FROM users LIMIT 1`).get() as { id: string } | undefined;
  if (any?.id) return any.id;

  return null;
}

async function main() {
  const authorUserId = ensureAuthorUserId();
  if (!authorUserId) {
    console.error("No users found in DB. Create at least one user (director/admin) and retry.");
    process.exit(1);
  }

  const positionNames = ["Менеджер", "Дизайнер", "Печатник", "Монтажник", "Склад"];
  const positionIds = positionNames.map((n) => ensurePosition(n));

  const categoryNames = ["Ошибка", "План", "Напоминание"];
  const categoryIds = categoryNames.map((n) => ensureCategory(n));

  const templates: Array<{ title: string; body: string }> = [
    {
      title: "Важное",
      body: "Пожалуйста, фиксируйте результат работы в конце смены (кратко: что сделано / что осталось).",
    },
    {
      title: "План на неделю",
      body: "На этой неделе приоритет: сроки и чистота в коммуникации. Если есть блокеры — пишите сразу.",
    },
    {
      title: "Напоминание по дисциплине",
      body: "Напоминаю: приходим вовремя. Если опаздываете — предупреждайте заранее.",
    },
    {
      title: "Ошибки в макетах",
      body: "Участились ошибки в финальных файлах. Перед печатью — обязательная проверка: размеры, вылеты, шрифты.",
    },
    {
      title: "Склад",
      body: "Склад: провести инвентаризацию расходников, до пятницы сдать список недостающего.",
    },
    {
      title: "Безопасность",
      body: "Монтаж: соблюдаем технику безопасности. Проверяем крепёж и используем СИЗ.",
    },
    {
      title: "Печать",
      body: "Печатник: перед стартом тиража — тестовый прогон и согласование цвета.",
    },
    {
      title: "Коммуникация",
      body: "Менеджер: фиксируем все договорённости письменно (в чате/задачах).",
    },
    {
      title: "Чистота",
      body: "В конце дня убираем рабочее место. Это обязательное правило для всех отделов.",
    },
    {
      title: "Срочно",
      body: "Сегодня возможны изменения по заказам. Следите за обновлениями и оперативно отвечайте.",
    },
  ];

  const insertPost = db.prepare(
    `INSERT INTO board_posts (id, authorUserId, categoryId, text, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertTarget = db.prepare(
    `INSERT OR IGNORE INTO board_post_targets (postId, positionId, createdAt)
     VALUES (?, ?, ?)`
  );

  const now = Date.now();

  db.exec("BEGIN");
  try {
    for (let i = 0; i < 10; i++) {
      const postId = newId();
      const createdAt = now - randInt(0, 13) * 24 * 60 * 60 * 1000 - randInt(0, 8) * 60 * 60 * 1000;
      const updatedAt = createdAt;

      const categoryId = categoryIds[i % categoryIds.length];
      const t = templates[i % templates.length];
      const text = `${t.title}:\n${t.body}`;

      insertPost.run(postId, authorUserId, categoryId, text, createdAt, updatedAt);

      const targets = pickMany(positionIds, 1, 3);
      for (const positionId of targets) {
        insertTarget.run(postId, positionId, createdAt);
      }
    }

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  console.log("Board demo posts inserted: 10");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
