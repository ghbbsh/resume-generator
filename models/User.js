/**
 * @file 用户模型
 * @description 用户数据的数据库操作
 */
const { getDatabase } = require('../database');

const User = {
  /**
   * 根据ID查找用户
   */
  findById(id) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },

  /**
   * 根据用户名查找用户
   */
  findByUsername(username) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  },

  /**
   * 根据邮箱查找用户
   */
  findByEmail(email) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  },

  /**
   * 创建新用户
   */
  create({ username, email, password_hash, full_name = '', phone = '' }) {
    const db = getDatabase();
    const result = db.prepare(`
      INSERT INTO users (username, email, password_hash, full_name, phone)
      VALUES (?, ?, ?, ?, ?)
    `).run(username, email, password_hash, full_name, phone);
    return this.findById(result.lastInsertRowid);
  },

  /**
   * 更新用户资料
   */
  update(id, fields) {
    const db = getDatabase();
    const allowed = ['full_name', 'phone', 'bio'];
    const updates = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        updates.push(`${key} = ?`);
        values.push(fields[key]);
      }
    }
    if (updates.length > 0) {
      updates.push("updated_at = datetime('now')");
      values.push(id);
      db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }
    return this.findById(id);
  },

  /**
   * 更新最后登录时间
   */
  updateLastLogin(id) {
    const db = getDatabase();
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(id);
  },

  /**
   * 转换为安全对象（不含密码）
   */
  toSafeObject(user) {
    if (!user) return null;
    const { password_hash, ...safe } = user;
    return safe;
  },

  /**
   * 获取用户统计数据
   */
  getStats(id) {
    const db = getDatabase();
    const skillCount = db.prepare('SELECT COUNT(*) as count FROM skills WHERE user_id = ? AND is_active = 1').get(id);
    const expCount = db.prepare('SELECT COUNT(*) as count FROM experiences WHERE user_id = ?').get(id);
    const projectCount = db.prepare('SELECT COUNT(*) as count FROM projects WHERE user_id = ?').get(id);
    const resumeCount = db.prepare('SELECT COUNT(*) as count FROM resumes WHERE user_id = ?').get(id);
    return {
      skillCount: skillCount.count,
      expCount: expCount.count,
      projectCount: projectCount.count,
      resumeCount: resumeCount.count,
    };
  },
};

module.exports = User;
