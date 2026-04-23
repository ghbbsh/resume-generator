/**
 * @file 数据库初始化
 * @description 初始化SQLite数据库连接和表结构
 * 提供兼容better-sqlite3的API接口，底层使用sql.js纯JS实现
 */
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');
const config = require('../config');

let db = null;
let SQL = null;

const DB_PATH = config.database.path;

/**
 * 兼容better-sqlite3的Statement包装
 */
class StatementWrapper {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql;
  }

  /**
   * 查询所有行 - 支持参数绑定
   */
  all(...params) {
    try {
      const stmt = this.db.prepare(this.sql);
      if (params.length > 0) stmt.bind(params);
      const results = [];
      while (stmt.step()) results.push(stmt.getAsObject());
      stmt.free();
      return results;
    } catch (e) {
      // 如果参数化查询失败，尝试手动替换（sql.js对某些类型支持有限）
      if (this.sql.trim().toUpperCase().startsWith('SELECT')) {
        return this._selectWithReplace(...params);
      }
      throw e;
    }
  }

  /**
   * 查询单行
   */
  get(...params) {
    const results = this.all(...params);
    return results.length > 0 ? results[0] : undefined;
  }

  /**
   * 执行INSERT/UPDATE/DELETE
   */
  run(...params) {
    const stmt = this.db.prepare(this.sql);
    if (params.length > 0) {
      // sql.js对undefined支持有限，转成null
      const safeParams = params.map(p => p === undefined ? null : p);
      stmt.bind(safeParams);
    }
    const result = stmt.step();
    stmt.free();

    // 获取lastInsertRowid和changes
    let lastInsertRowid = 0;
    let changes = 0;
    try {
      const row = this.db.exec("SELECT last_insert_rowid() as id, changes() as ch");
      if (row.length > 0 && row[0].values.length > 0) {
        lastInsertRowid = row[0].values[0][0];
        changes = row[0].values[0][1];
      }
    } catch (_) {}

    return { lastInsertRowid, changes };
  }

  /**
   * 备选方案：手动替换参数（处理sql.js的参数化查询限制）
   */
  _selectWithReplace(...params) {
    if (params.length === 0) {
      return this.db.exec(this.sql).reduce((acc, r) => {
        const cols = r.columns;
        r.values.forEach(v => {
          const obj = {};
          cols.forEach((c, i) => { obj[c] = v[i]; });
          acc.push(obj);
        });
        return acc;
      }, []);
    }
    // 用?替换参数
    let idx = 0;
    const processedSql = this.sql.replace(/\?/g, () => {
      const val = params[idx++];
      if (val === null || val === undefined) return 'NULL';
      if (typeof val === 'number') return val.toString();
      return `'${String(val).replace(/'/g, "''")}'`;
    });
    try {
      return this.db.exec(processedSql).reduce((acc, r) => {
        const cols = r.columns;
        r.values.forEach(v => {
          const obj = {};
          cols.forEach((c, i) => { obj[c] = v[i]; });
          acc.push(obj);
        });
        return acc;
      }, []);
    } catch (e) {
      // fallback: 如果exec失败，尝试用prepare
      const stmt = this.db.prepare(processedSql);
      const results = [];
      while (stmt.step()) results.push(stmt.getAsObject());
      stmt.free();
      return results;
    }
  }
}

/**
 * 兼容better-sqlite3的Database包装
 */
class DatabaseWrapper {
  constructor(sqlDb) {
    this.db = sqlDb;
  }

  prepare(sql) {
    return new StatementWrapper(this.db, sql);
  }

  run(sql, params) {
    try {
      this.db.run(sql, params);
      return { changes: this.db.getRowsModified() };
    } catch (e) {
      // 尝试手动替换参数
      if (params && params.length > 0) {
        let idx = 0;
        const processed = sql.replace(/\?/g, () => {
          const val = params[idx++];
          if (val === null || val === undefined) return 'NULL';
          if (typeof val === 'number') return val.toString();
          return `'${String(val).replace(/'/g, "''")}'`;
        });
        this.db.run(processed);
        return { changes: this.db.getRowsModified() };
      }
      this.db.run(sql);
      return { changes: this.db.getRowsModified() };
    }
  }

  exec(sql) {
    return this.db.exec(sql);
  }

  export() {
    return this.db.export();
  }

  close() {
    this.db.close();
  }
}

/**
 * 初始化数据库引擎
 */
async function initDatabase() {
  SQL = await initSqlJs();
  getDatabase();
}

/**
 * 获取数据库实例（单例）
 */
function getDatabase() {
  if (db) return db;

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let sqlDb;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  sqlDb.run('PRAGMA foreign_keys = ON');
  db = new DatabaseWrapper(sqlDb);
  initializeSchema();
  saveDatabase();

  return db;
}

/**
 * 将数据库保存到文件
 */
function saveDatabase() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

/**
 * 初始化数据库表结构
 */
function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      is_admin INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT DEFAULT '',
      proficiency_level TEXT DEFAULT 'intermediate',
      years_of_experience INTEGER DEFAULT 0,
      description TEXT DEFAULT '',
      keywords TEXT DEFAULT '[]',
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      company_name TEXT NOT NULL,
      job_title TEXT NOT NULL,
      industry TEXT DEFAULT '',
      start_date TEXT,
      end_date TEXT,
      is_current INTEGER DEFAULT 0,
      location TEXT DEFAULT '',
      description TEXT DEFAULT '',
      achievements TEXT DEFAULT '[]',
      skills_used TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      role TEXT DEFAULT '',
      url TEXT DEFAULT '',
      technologies TEXT DEFAULT '[]',
      start_date TEXT,
      end_date TEXT,
      is_ongoing INTEGER DEFAULT 0,
      achievements TEXT DEFAULT '[]',
      skills_demonstrated TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS education (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      institution TEXT NOT NULL,
      degree TEXT DEFAULT '',
      field_of_study TEXT DEFAULT '',
      start_date TEXT,
      end_date TEXT,
      gpa REAL,
      description TEXT DEFAULT '',
      achievements TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS job_postings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      company TEXT DEFAULT '',
      industry TEXT DEFAULT '',
      description TEXT NOT NULL,
      requirements TEXT DEFAULT '[]',
      extracted_keywords TEXT DEFAULT '{}',
      location TEXT DEFAULT '',
      salary_range TEXT DEFAULT '',
      experience_level TEXT DEFAULT '',
      education_requirement TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      job_posting_id INTEGER,
      title TEXT NOT NULL,
      template_name TEXT DEFAULT 'professional',
      content TEXT DEFAULT '{}',
      matched_skills TEXT DEFAULT '[]',
      match_score REAL DEFAULT 0,
      optimization_notes TEXT DEFAULT '[]',
      file_path TEXT DEFAULT '',
      file_format TEXT DEFAULT 'html',
      is_favorite INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (job_posting_id) REFERENCES job_postings(id) ON DELETE SET NULL
    )
  `);
}

/**
 * 关闭数据库连接
 */
function closeDatabase() {
  if (db) {
    saveDatabase();
    db.close();
    db = null;
  }
}

/**
 * 重置数据库（仅开发环境使用）
 */
function resetDatabase() {
  if (db) {
    db.exec('DROP TABLE IF EXISTS resumes');
    db.exec('DROP TABLE IF EXISTS job_postings');
    db.exec('DROP TABLE IF EXISTS education');
    db.exec('DROP TABLE IF EXISTS projects');
    db.exec('DROP TABLE IF EXISTS experiences');
    db.exec('DROP TABLE IF EXISTS skills');
    db.exec('DROP TABLE IF EXISTS users');
    initializeSchema();
    saveDatabase();
  }
}

module.exports = { getDatabase, initDatabase, closeDatabase, resetDatabase, saveDatabase };
