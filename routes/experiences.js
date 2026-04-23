/**
 * @file 工作经验路由
 */
const express = require('express');
const Experience = require('../models/Experience');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const experiences = Experience.findByUserId(req.session.userId);
  res.json({ experiences, total: experiences.length });
});

router.get('/:id', requireAuth, (req, res) => {
  const exp = Experience.findById(parseInt(req.params.id), req.session.userId);
  if (!exp) return res.status(404).json({ error: '工作经验不存在' });
  res.json({ experience: exp });
});

router.post('/', requireAuth, (req, res) => {
  const exp = Experience.create({ user_id: req.session.userId, ...req.body });
  res.status(201).json({ message: '创建成功', experience: exp });
});

router.put('/:id', requireAuth, (req, res) => {
  const exp = Experience.update(parseInt(req.params.id), req.session.userId, req.body);
  if (!exp) return res.status(404).json({ error: '工作经验不存在' });
  res.json({ message: '更新成功', experience: exp });
});

router.delete('/:id', requireAuth, (req, res) => {
  const result = Experience.delete(parseInt(req.params.id), req.session.userId);
  if (result.changes === 0) return res.status(404).json({ error: '工作经验不存在' });
  res.json({ message: '删除成功' });
});

module.exports = router;
