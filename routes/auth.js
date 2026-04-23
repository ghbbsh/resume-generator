/**
 * @file 用户认证路由
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// 注册页面
router.get('/register', (req, res) => {
  if (req.session.userId) return res.redirect('/dashboard');
  res.render('register');
});

// 注册API
router.post('/register', (req, res) => {
  const { username, email, password, full_name } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: '缺少必填字段', message: '用户名、邮箱和密码是必填的' });
  }
  if (User.findByUsername(username)) return res.status(409).json({ error: '用户名已存在' });
  if (User.findByEmail(email)) return res.status(409).json({ error: '邮箱已存在' });
  const hash = bcrypt.hashSync(password, 10);
  const user = User.create({ username, email, password_hash: hash, full_name });
  req.session.userId = user.id;
  res.status(201).json({ message: '注册成功', user: User.toSafeObject(user) });
});

// 登录页面
router.get('/login', (req, res) => {
  if (req.session.userId) return res.redirect('/dashboard');
  res.render('login');
});

// 登录API
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: '用户名和密码是必填的' });
  const user = User.findByUsername(username) || User.findByEmail(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  if (!user.is_active) return res.status(403).json({ error: '账户已禁用' });
  req.session.userId = user.id;
  User.updateLastLogin(user.id);
  res.json({ message: '登录成功', user: User.toSafeObject(user) });
});

// 登出
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: '登出成功' });
});

// 获取用户资料
router.get('/profile', requireAuth, (req, res) => {
  const user = User.findById(req.session.userId);
  res.json({ user: User.toSafeObject(user) });
});

// 更新用户资料
router.put('/profile', requireAuth, (req, res) => {
  const user = User.update(req.session.userId, req.body);
  res.json({ message: '更新成功', user: User.toSafeObject(user) });
});

// 获取用户统计
router.get('/stats', requireAuth, (req, res) => {
  const stats = User.getStats(req.session.userId);
  res.json({ stats });
});

module.exports = router;
