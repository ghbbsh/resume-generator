/**
 * @file 应用配置
 * @description 集中管理所有应用配置项
 */
require('dotenv').config();
const path = require('path');

module.exports = {
  // 应用基础配置
  app: {
    name: '智能简历生成器',
    version: '1.0.0',
    port: parseInt(process.env.PORT) || 5000,
    host: process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
    env: process.env.NODE_ENV || 'development',
  },

  // 会话配置
  session: {
    secret: process.env.SESSION_SECRET || 'resume-generator-secret-key-2026',
    maxAge: 24 * 60 * 60 * 1000, // 24小时
  },

  // 数据库配置
  database: {
    // 优先使用环境变量指定的路径
    path: process.env.DATABASE_PATH || (process.env.NODE_ENV === 'production'
      ? path.join(require('os').tmpdir(), 'resume_generator.db')
      : path.join(__dirname, '..', 'data', 'resume_generator.db')),
  },

  // 文件路径
  paths: {
    uploads: path.join(__dirname, '..', 'uploads'),
    data: path.join(__dirname, '..', 'data'),
    keywordsFile: path.join(__dirname, '..', 'data', 'skills_keywords.json'),
  },

  // 简历配置
  resume: {
    maxVersions: 10,
    defaultTemplate: 'professional',
    matchThreshold: 0.3,
    templates: {
      professional: { name: '专业经典', maxPages: 2 },
      modern: { name: '现代简约', maxPages: 2 },
      technical: { name: '技术专精', maxPages: 3 },
    },
  },

  // 文件上传
  upload: {
    maxSize: 16 * 1024 * 1024, // 16MB
    allowedExtensions: ['pdf', 'doc', 'docx', 'txt', 'json'],
  },
};
