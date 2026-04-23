/**
 * @file 简历模型
 */
const { getDatabase } = require('../database');

const Resume = {
  findByUserId(userId, { isFavorite, page = 1, perPage = 10 } = {}) {
    const db = getDatabase();
    let sql = 'SELECT * FROM resumes WHERE user_id=?';
    const params = [userId];
    if (isFavorite !== undefined) { sql += ' AND is_favorite=?'; params.push(isFavorite ? 1 : 0); }
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(perPage, (page - 1) * perPage);
    return db.prepare(sql).all(...params);
  },
  countByUserId(userId, { isFavorite } = {}) {
    const db = getDatabase();
    let sql = 'SELECT COUNT(*) as count FROM resumes WHERE user_id=?';
    const params = [userId];
    if (isFavorite !== undefined) { sql += ' AND is_favorite=?'; params.push(isFavorite ? 1 : 0); }
    return db.prepare(sql).get(...params).count;
  },
  findById(id, userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM resumes WHERE id=? AND user_id=?').get(id, userId);
  },
  create({ user_id, job_posting_id, title, template_name, content, matched_skills, match_score, optimization_notes, file_format }) {
    const db = getDatabase();
    const r = db.prepare(`INSERT INTO resumes (user_id,job_posting_id,title,template_name,content,matched_skills,match_score,optimization_notes,file_format) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(user_id, job_posting_id, title, template_name||'professional', JSON.stringify(content||{}), JSON.stringify(matched_skills||[]), match_score||0, JSON.stringify(optimization_notes||[]), file_format||'html');
    return this.findById(r.lastInsertRowid, user_id);
  },
  toggleFavorite(id, userId) {
    const db = getDatabase();
    const resume = this.findById(id, userId);
    if (!resume) return null;
    const newVal = resume.is_favorite ? 0 : 1;
    db.prepare('UPDATE resumes SET is_favorite=?, updated_at=datetime(\'now\') WHERE id=? AND user_id=?').run(newVal, id, userId);
    return { ...resume, is_favorite: newVal };
  },
  delete(id, userId) {
    const db = getDatabase();
    return db.prepare('DELETE FROM resumes WHERE id=? AND user_id=?').run(id, userId);
  },
  getStats(userId) {
    const db = getDatabase();
    const total = db.prepare('SELECT COUNT(*) as c FROM resumes WHERE user_id=?').get(userId).c;
    const avgScore = db.prepare('SELECT AVG(match_score) as s FROM resumes WHERE user_id=?').get(userId).s;
    return { total, avgScore: avgScore ? Math.round(avgScore * 100) / 100 : 0 };
  },
};
module.exports = Resume;
