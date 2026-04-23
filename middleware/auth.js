/**
 * @file 认证中间件
 * @description 用户登录状态验证中间件
 */

/**
 * 验证用户是否已登录
 */
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    if (req.xhr || req.path.startsWith('/api/')) {
      return res.status(401).json({ error: '请先登录', status_code: 401 });
    }
    return res.redirect('/login');
  }
  next();
}

/**
 * 注入用户数据到模板
 */
function injectUser(req, res, next) {
  res.locals.currentUser = null;
  res.locals.isAuthenticated = false;
  if (req.session.userId) {
    const User = require('../models/User');
    const user = User.findById(req.session.userId);
    if (user) {
      res.locals.currentUser = User.toSafeObject(user);
      res.locals.isAuthenticated = true;
    }
  }
  next();
}

module.exports = { requireAuth, injectUser };
