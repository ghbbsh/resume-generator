/**
 * @file 技能模型
 * @description 技能数据的数据库操作
 */
const { getDatabase } = require('../database');

const Skill = {
  /**
   * 获取用户的所有技能
   */
  findByUserId(userId, { category, isActive } = {}) {
    const db = getDatabase();
    let sql = 'SELECT * FROM skills WHERE user_id = ?';
    const params = [userId];
    if (category) { sql += ' AND category = ?'; params.push(category); }
    if (isActive !== undefined) { sql += ' AND is_active = ?'; params.push(isActive ? 1 : 0); }
    sql += ' ORDER BY category, name';
    return db.prepare(sql).all(...params);
  },

  /**
   * 根据ID查找技能
   */
  findById(id, userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM skills WHERE id = ? AND user_id = ?').get(id, userId);
  },

  /**
   * 创建技能
   */
  create({ user_id, name, category, proficiency_level, years_of_experience, description, keywords }) {
    const db = getDatabase();
    const result = db.prepare(`
      INSERT INTO skills (user_id, name, category, proficiency_level, years_of_experience, description, keywords)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(user_id, name, category || '', proficiency_level || 'intermediate',
      years_of_experience || 0, description || '', JSON.stringify(keywords || []));
    return this.findById(result.lastInsertRowid, user_id);
  },

  /**
   * 更新技能
   */
  update(id, userId, fields) {
    const db = getDatabase();
    const allowed = ['name', 'category', 'proficiency_level', 'years_of_experience', 'description', 'is_active'];
    const updates = []; const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) { updates.push(`${key} = ?`); values.push(fields[key]); }
    }
    if (fields.keywords) { updates.push('keywords = ?'); values.push(JSON.stringify(fields.keywords)); }
    if (updates.length > 0) {
      updates.push("updated_at = datetime('now')");
      values.push(id, userId);
      db.prepare(`UPDATE skills SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
    }
    return this.findById(id, userId);
  },

  /**
   * 删除技能
   */
  delete(id, userId) {
    const db = getDatabase();
    return db.prepare('DELETE FROM skills WHERE id = ? AND user_id = ?').run(id, userId);
  },

  /**
   * 批量导入技能
   */
  batchCreate(userId, skills) {
    const db = getDatabase();
    const insert = db.prepare(`
      INSERT INTO skills (user_id, name, category, proficiency_level, years_of_experience, description, keywords)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const results = [];
    for (const skill of skills) {
      const result = insert.run(userId, skill.name, skill.category || '',
        skill.proficiency_level || 'intermediate', skill.years_of_experience || 0,
        skill.description || '', JSON.stringify(skill.keywords || []));
      results.push({ id: result.lastInsertRowid, ...skill });
    }
    return results;
  },
};

module.exports = Skill;
