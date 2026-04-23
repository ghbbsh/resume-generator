/**
 * @file 工作经验模型
 */
const { getDatabase } = require('../database');

const Experience = {
  findByUserId(userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM experiences WHERE user_id = ? ORDER BY is_current DESC, start_date DESC').all(userId);
  },
  findById(id, userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM experiences WHERE id = ? AND user_id = ?').get(id, userId);
  },
  create({ user_id, company_name, job_title, industry, start_date, end_date, is_current, location, description, achievements, skills_used }) {
    const db = getDatabase();
    const r = db.prepare(`INSERT INTO experiences (user_id, company_name, job_title, industry, start_date, end_date, is_current, location, description, achievements, skills_used) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run(user_id, company_name, job_title, industry||'', start_date||null, end_date||null, is_current?1:0, location||'', description||'', JSON.stringify(achievements||[]), JSON.stringify(skills_used||[]));
    return this.findById(r.lastInsertRowid, user_id);
  },
  update(id, userId, fields) {
    const db = getDatabase();
    const allowed = ['company_name','job_title','industry','location','description','is_current'];
    const updates=[]; const values=[];
    for(const k of allowed) { if(fields[k]!==undefined) { updates.push(`${k}=?`); values.push(fields[k]); } }
    ['start_date','end_date'].forEach(k => { if(fields[k]) { updates.push(`${k}=?`); values.push(fields[k]); }});
    if(fields.achievements) { updates.push('achievements=?'); values.push(JSON.stringify(fields.achievements)); }
    if(fields.skills_used) { updates.push('skills_used=?'); values.push(JSON.stringify(fields.skills_used)); }
    if(updates.length>0) { updates.push("updated_at=datetime('now')"); values.push(id,userId);
      db.prepare(`UPDATE experiences SET ${updates.join(',')} WHERE id=? AND user_id=?`).run(...values); }
    return this.findById(id, userId);
  },
  delete(id, userId) {
    const db = getDatabase();
    return db.prepare('DELETE FROM experiences WHERE id=? AND user_id=?').run(id, userId);
  },
};
module.exports = Experience;
