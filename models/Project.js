/**
 * @file 项目经验模型
 */
const { getDatabase } = require('../database');

const Project = {
  findByUserId(userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM projects WHERE user_id=? ORDER BY is_ongoing DESC, start_date DESC').all(userId);
  },
  findById(id, userId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM projects WHERE id=? AND user_id=?').get(id, userId);
  },
  create({ user_id, name, description, role, url, technologies, start_date, end_date, is_ongoing, achievements, skills_demonstrated }) {
    const db = getDatabase();
    const r = db.prepare(`INSERT INTO projects (user_id,name,description,role,url,technologies,start_date,end_date,is_ongoing,achievements,skills_demonstrated) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run(user_id, name, description||'', role||'', url||'', JSON.stringify(technologies||[]), start_date||null, end_date||null, is_ongoing?1:0, JSON.stringify(achievements||[]), JSON.stringify(skills_demonstrated||[]));
    return this.findById(r.lastInsertRowid, user_id);
  },
  update(id, userId, fields) {
    const db = getDatabase();
    const allowed = ['name','description','role','url','is_ongoing'];
    const updates=[]; const values=[];
    for(const k of allowed) { if(fields[k]!==undefined) { updates.push(`${k}=?`); values.push(fields[k]); } }
    ['start_date','end_date'].forEach(k=>{if(fields[k]){updates.push(`${k}=?`);values.push(fields[k]);}});
    if(fields.technologies) { updates.push('technologies=?'); values.push(JSON.stringify(fields.technologies)); }
    if(fields.achievements) { updates.push('achievements=?'); values.push(JSON.stringify(fields.achievements)); }
    if(fields.skills_demonstrated) { updates.push('skills_demonstrated=?'); values.push(JSON.stringify(fields.skills_demonstrated)); }
    if(updates.length>0) { updates.push("updated_at=datetime('now')"); values.push(id,userId);
      db.prepare(`UPDATE projects SET ${updates.join(',')} WHERE id=? AND user_id=?`).run(...values); }
    return this.findById(id, userId);
  },
  delete(id, userId) {
    const db = getDatabase();
    return db.prepare('DELETE FROM projects WHERE id=? AND user_id=?').run(id, userId);
  },
};
module.exports = Project;
