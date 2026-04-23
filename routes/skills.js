/**
 * @file 技能管理路由
 */
const express = require('express');
const Skill = require('../models/Skill');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const skills = Skill.findByUserId(req.session.userId, req.query);
  res.json({ skills, total: skills.length });
});

router.get('/:id', requireAuth, (req, res) => {
  const skill = Skill.findById(parseInt(req.params.id), req.session.userId);
  if (!skill) return res.status(404).json({ error: '技能不存在' });
  res.json({ skill });
});

router.post('/', requireAuth, (req, res) => {
  const skill = Skill.create({ user_id: req.session.userId, ...req.body });
  res.status(201).json({ message: '技能创建成功', skill });
});

router.put('/:id', requireAuth, (req, res) => {
  const skill = Skill.update(parseInt(req.params.id), req.session.userId, req.body);
  if (!skill) return res.status(404).json({ error: '技能不存在' });
  res.json({ message: '技能更新成功', skill });
});

router.delete('/:id', requireAuth, (req, res) => {
  const result = Skill.delete(parseInt(req.params.id), req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: '技能不存在' });
  res.json({ message: '技能删除成功' });
});

router.post('/batch', requireAuth, (req, res) => {
  const { skills } = req.body;
  if (!skills) return res.status(400).json({ error: '请提供技能列表' });
  const created = Skill.batchCreate(req.session.userId, skills);
  res.status(201).json({ message: `成功导入${created.length}项技能`, created });
});

module.exports = router;
