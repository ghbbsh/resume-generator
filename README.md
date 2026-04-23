# 智能简历生成器

基于个人能力库，自动匹配岗位要求，生成定制化简历的智能Web应用。

## 功能特性

- **个人能力库管理**：集中管理技能、工作经验、项目经历、教育背景
- **智能匹配算法**：基于关键词和语义分析，精准匹配岗位需求
- **一键简历生成**：多套精美模板，一键生成专业简历
- **匹配度分析**：计算技能匹配度，提供优化建议
- **简历优化**：自动优化简历内容，提升竞争力

## 技术栈

- **后端**：Node.js + Express.js
- **数据库**：SQLite (sql.js 纯JS实现)
- **前端**：EJS模板引擎 + Bootstrap 5
- **会话管理**：express-session
- **密码加密**：bcryptjs

## 快速开始

### 本地运行

1. **克隆仓库**
   ```bash
   git clone https://github.com/yourusername/resume-generator.git
   cd resume-generator
   ```

2. **安装依赖**
   ```bash
   npm install
   ```

3. **启动应用**
   ```bash
   npm start
   ```

4. **访问应用**
   打开浏览器访问 [http://localhost:5000](http://localhost:5000)

### 部署到 Render

1. 在 [render.com](https://render.com) 注册账号
2. 点击 "New" → "Web Service"
3. 连接你的 GitHub 仓库
4. 配置：
   - **Name**: `resume-generator`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node app.js`
   - **Plan**: Free
5. 添加环境变量（复制 `.env.example` 内容）
6. 点击 "Create Web Service"

## 使用指南

### 1. 注册账号
首次使用需要注册账号，填写基本信息。

### 2. 完善能力库
- **技能**：添加专业技能，设置熟练程度和经验年限
- **工作经验**：填写工作经历，描述职责和成就
- **项目经历**：记录项目经验，突出技术栈和成果
- **教育背景**：填写学历信息

### 3. 添加岗位要求
粘贴招聘岗位描述，系统自动提取关键词。

### 4. 生成简历
选择岗位和模板，一键生成定制化简历。

### 5. 分析优化
查看匹配度分析，根据建议优化简历内容。

## 项目结构

```
resume-generator/
├── app.js                 # 应用主入口
├── config/               # 配置文件
├── database/             # 数据库配置
├── models/               # 数据模型
├── routes/               # API路由
├── services/             # 业务服务
├── middleware/           # 中间件
├── views/                # EJS模板
├── public/               # 静态资源
│   ├── css/             # 样式表
│   └── js/              # 前端脚本
├── data/                 # 数据文件
└── uploads/              # 上传文件
```

## API接口

- `GET /api/health` - 健康检查
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/skills` - 获取技能列表
- `POST /api/skills` - 添加技能
- `GET /api/jobs` - 获取岗位列表
- `POST /api/jobs` - 添加岗位要求
- `POST /api/resumes/generate` - 生成简历
- `POST /api/resumes/match-analysis` - 匹配度分析

## 环境变量

创建 `.env` 文件：

```env
PORT=5000
HOST=127.0.0.1
NODE_ENV=development
SESSION_SECRET=your-secret-key
```

## 开发说明

### 数据库初始化
应用首次启动时会自动创建SQLite数据库和表结构。

### 数据持久化
- 用户数据存储在 `data/resume_generator.db`
- 会话数据存储在 `data/sessions/`
- 上传文件存储在 `uploads/`

### 匹配算法
核心匹配算法在 `services/matchingService.js`：
- 关键词提取（技术技能、软技能、行业关键词）
- 同义词映射（Python ↔ python3, JavaScript ↔ JS）
- Jaccard相似度计算
- 熟练程度加权评分

## 许可证

MIT License