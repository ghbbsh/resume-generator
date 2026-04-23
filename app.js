/**
 * @file 应用主入口
 * @description Express服务器配置、中间件注册、路由挂载
 */
const path = require('path');
const express = require('express');
const session = require('express-session');
const FileStore = require('session-file-store')(session);
const config = require('./config');

const app = express();

// ==================== 中间件 ====================

// 静态文件服务 - 放在最前面以确保静态文件请求不被其他中间件干扰
app.use(express.static(path.join(__dirname, 'public'), {
  etag: true,
  lastModified: true,
  setHeaders: (res, path) => {
    // 设置缓存控制头
    res.set('Cache-Control', 'public, max-age=3600');
  }
}));

// 请求日志中间件（用于调试静态文件问题）
app.use((req, res, next) => {
  // 记录所有请求（除了健康检查，避免日志过多）
  if (req.path !== '/api/health') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - IP: ${req.ip}`);
  }
  next();
});

// CORS配置（允许凭证）
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// 请求体解析
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 会话管理
let sessionStore;
if (config.app.env === 'production') {
  // 生产环境使用内存存储（Render等无状态环境）
  // 抑制MemoryStore生产环境警告
  const MemoryStore = session.MemoryStore;
  class ProductionMemoryStore extends MemoryStore {
    constructor() {
      super();
      // 覆盖警告方法
      this.on('warning', (warning) => {
        // 在生产环境中忽略MemoryStore警告
        if (warning && warning.message && warning.message.includes('MemoryStore')) {
          console.log('忽略MemoryStore生产环境警告（Render无状态环境）');
        } else {
          console.warn('Session store warning:', warning);
        }
      });
    }
  }
  sessionStore = new ProductionMemoryStore();
} else {
  // 开发环境使用文件存储
  sessionStore = new FileStore({ path: path.join(config.paths.data, 'sessions'), retries: 0 });
}

app.use(session({
  store: sessionStore,
  secret: config.session.secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: config.session.maxAge,
    httpOnly: true,
    secure: config.app.env === 'production',
    sameSite: config.app.env === 'production' ? 'none' : 'lax'
  },
}));

// 信任代理（Render等平台需要）
if (config.app.env === 'production') {
  app.set('trust proxy', 1);
}

// 视图引擎
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 布局引擎
const expressLayouts = require('express-ejs-layouts');
app.use(expressLayouts);
app.set('layout', 'layout');

// ==================== 路由 ====================

// 页面路由
app.get('/', (req, res) => {
  if (req.session.userId) return res.redirect('/dashboard');
  res.render('index', { user: null });
});

app.get('/dashboard', (req, res) => {
  if (!req.session.userId) return res.redirect('/login');
  res.render('dashboard', { user: { id: req.session.userId } });
});

app.get('/login', (req, res) => {
  if (req.session.userId) return res.redirect('/dashboard');
  res.render('login', { user: null });
});

app.get('/register', (req, res) => {
  if (req.session.userId) return res.redirect('/dashboard');
  res.render('register', { user: null });
});

// API路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/skills', require('./routes/skills'));
app.use('/api/experiences', require('./routes/experiences'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/education', require('./routes/education'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/resumes', require('./routes/resumes'));

// API健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', version: '1.0.0' });
});

// ==================== 错误处理 ====================

// 404
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: '接口不存在' });
  }
  res.status(404).render('error', { message: '页面未找到', user: null });
});

// 500
app.use((err, req, res, _next) => {
  console.error('服务器错误:', err);
  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: '服务器内部错误' });
  }
  res.status(500).render('error', { message: '服务器内部错误', user: null });
});

// ==================== 启动 ====================

const { initDatabase } = require('./database');

// 启动服务器
async function startServer() {
  try {
    console.log('正在启动服务器...');
    console.log(`环境: ${config.app.env}`);
    console.log(`主机: ${config.app.host}`);
    console.log(`端口: ${config.app.port}`);

    await initDatabase();
    console.log('数据库初始化完成');

    app.listen(config.app.port, config.app.host, () => {
      console.log(`${config.app.name} v${config.app.version} 已启动`);
      console.log(`访问地址: http://${config.app.host}:${config.app.port}`);
      console.log(`静态文件目录: ${path.join(__dirname, 'public')}`);
    });
  } catch (err) {
    console.error('启动失败:', err);
    console.error('错误详情:', err.message);
    console.error('错误堆栈:', err.stack);
    process.exit(1);
  }
}

startServer();

module.exports = app;
