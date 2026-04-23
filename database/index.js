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

    // 写入后保存数据库到文件
    if (changes > 0) {
      try {
        saveDatabase();
      } catch (err) {
        console.warn('保存数据库失败:', err.message);
      }
    }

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
    let changes = 0;
    try {
      this.db.run(sql, params);
      changes = this.db.getRowsModified();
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
        changes = this.db.getRowsModified();
      } else {
        this.db.run(sql);
        changes = this.db.getRowsModified();
      }
    }

    // 写入后保存数据库到文件
    if (changes > 0) {
      try {
        saveDatabase();
      } catch (err) {
        console.warn('保存数据库失败:', err.message);
      }
    }

    return { changes };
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
  try {
    console.log('正在初始化SQL.js...');
    SQL = await initSqlJs();
    console.log('SQL.js初始化成功');
    getDatabase();
    console.log('数据库连接已建立');
  } catch (err) {
    console.error('数据库初始化失败:', err);
    console.error('错误详情:', err.message);
    throw err; // 重新抛出错误以便上层处理
  }
}

/**
 * 获取数据库实例（单例）
 */
function getDatabase() {
  if (db) return db;

  console.log(`数据库路径: ${DB_PATH}`);
  console.log(`当前工作目录: ${process.cwd()}`);

  try {
    const dir = path.dirname(DB_PATH);
    console.log(`检查目录: ${dir}`);
    if (!fs.existsSync(dir)) {
      console.log(`目录不存在，创建目录: ${dir}`);
      fs.mkdirSync(dir, { recursive: true });
      console.log(`目录创建成功`);
    } else {
      console.log(`目录已存在`);
      // 检查目录权限
      try {
        const testFile = path.join(dir, '.test_write');
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
        console.log(`目录可写`);
      } catch (err) {
        console.warn(`目录不可写:`, err.message);
      }
    }
  } catch (err) {
    console.warn(`无法创建目录 ${path.dirname(DB_PATH)}:`, err.message);
    // 继续使用内存数据库
  }

  let sqlDb;
  try {
    console.log(`检查数据库文件是否存在: ${DB_PATH}`);
    if (fs.existsSync(DB_PATH)) {
      console.log(`数据库文件存在，尝试加载`);
      try {
        const stats = fs.statSync(DB_PATH);
        console.log(`数据库文件大小: ${stats.size} 字节`);
        const buffer = fs.readFileSync(DB_PATH);
        console.log(`文件读取成功，大小: ${buffer.length} 字节`);
        sqlDb = new SQL.Database(buffer);
        console.log(`从文件加载数据库成功: ${DB_PATH}`);
      } catch (readErr) {
        console.error(`读取数据库文件失败:`, readErr.message);
        throw readErr;
      }
    } else {
      console.log(`数据库文件不存在，创建新的内存数据库`);
      sqlDb = new SQL.Database();
    }
  } catch (err) {
    console.warn(`无法从文件加载数据库 ${DB_PATH}:`, err.message);
    console.warn('错误详情:', err);
    console.warn('使用内存数据库');
    sqlDb = new SQL.Database();
  }

  sqlDb.run('PRAGMA foreign_keys = ON');
  db = new DatabaseWrapper(sqlDb);
  console.log(`初始化数据库表结构...`);
  initializeSchema();
  console.log(`数据库表结构初始化完成`);
  saveDatabase();

  return db;
}

/**
 * 将数据库保存到文件
 */
function saveDatabase() {
  if (!db) {
    console.log('saveDatabase: 数据库未初始化');
    return;
  }
  try {
    console.log(`正在导出数据库数据...`);
    const data = db.export();
    console.log(`数据库数据大小: ${data.length} 字节`);
    console.log(`正在写入文件: ${DB_PATH}`);
    fs.writeFileSync(DB_PATH, Buffer.from(data));
    console.log(`数据库已保存到: ${DB_PATH}`);
    // 验证文件是否写入成功
    try {
      const stats = fs.statSync(DB_PATH);
      console.log(`文件保存验证: 大小 ${stats.size} 字节`);
    } catch (verifyErr) {
      console.warn(`无法验证保存的文件:`, verifyErr.message);
    }
  } catch (err) {
    console.warn(`无法保存数据库到文件 ${DB_PATH}:`, err.message);
    console.warn('错误堆栈:', err.stack);
    console.warn('数据库将在内存中运行，数据不会持久化');
    // 在生产环境中，我们可以接受内存数据库
    if (process.env.NODE_ENV !== 'production') {
      throw err; // 在开发环境中抛出错误
    }
  }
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
