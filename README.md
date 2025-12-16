# EnglishMax - 口语练习与评测系统

> 基于 React + CloudBase + 腾讯云智聆口语评测 的英语口语学习平台

---

## 📖 项目简介

EnglishMax 是一个完整的英语口语练习与评测系统，为教师和学生提供便捷的口语作业管理和智能评测功能。

### 核心功能

#### 👨‍🏫 教师端
- **学生管理**: 添加、编辑、删除学生信息，支持 Excel 批量导入
- **任务管理**: 发布口语练习任务，设置任务内容和截止时间
- **反馈审批**: 查看学生提交，手动触发 AI 诊断，审批作业
- **数据导出**: 导出学生提交记录和评测结果为 Excel
- **数据统计**: 查看学生练习统计和完成情况

#### 👨‍🎓 学生端
- **我的任务**: 查看进行中的口语练习任务
- **口语练习**: 录音提交作业，支持重录和试听
- **我的反馈**: 查看 AI 评分和教师反馈

---

## 🏗️ 技术架构

### 前端技术栈
- **框架**: React 18 + TypeScript + Vite
- **UI 组件**: TDesign React
- **样式**: Tailwind CSS
- **路由**: React Router v6
- **状态管理**: Context API
- **Excel 导出**: SheetJS (xlsx)

### 后端服务
- **BaaS 平台**: 腾讯云 CloudBase
- **数据库**: CloudBase NoSQL 文档数据库
- **云函数**: Node.js 18
- **AI 评测**: 腾讯云智聆口语评测 (SOE)
- **存储**: CloudBase 云存储

### 核心依赖
```json
{
  "@cloudbase/js-sdk": "^2.2.1",
  "react": "^18.3.1",
  "tdesign-icons-react": "^0.5.1",
  "tdesign-react": "^1.11.3",
  "xlsx": "^0.18.5"
}
```

---

## 📁 项目结构

```
englishmax/
├── src/
│   ├── pages/              # 页面组件
│   │   ├── Login.tsx       # 登录页
│   │   ├── TeacherDashboard.tsx    # 教师工作台
│   │   ├── StudentDashboard.tsx    # 学生工作台
│   │   ├── teacher/        # 教师端页面
│   │   │   ├── StudentManagement.tsx   # 学生管理
│   │   │   ├── TaskManagement.tsx      # 任务管理
│   │   │   ├── FeedbackApproval.tsx    # 反馈审批 (含AI诊断)
│   │   │   └── Statistics.tsx          # 数据统计
│   │   └── student/        # 学生端页面
│   │       ├── MyTasks.tsx             # 我的任务
│   │       ├── PracticePage.tsx        # 口语练习
│   │       └── MyFeedback.tsx          # 我的反馈
│   ├── contexts/           # 全局状态管理
│   │   ├── AppContextProvider.tsx   # 应用状态
│   │   ├── TaskContext.tsx          # 任务状态
│   │   └── SubmissionContext.tsx    # 提交状态
│   ├── utils/              # 工具函数
│   │   └── cloudbase.ts    # CloudBase SDK 初始化
│   └── services/           # API 服务
│       └── api.ts          # API 接口封装
├── cloudfunctions/         # 云函数
│   └── oral_evaluation/    # 口语评测云函数
│       ├── index.js        # 主函数
│       └── package.json    # 依赖配置
├── public/                 # 静态资源
├── rules/                  # AI 编辑器规则
└── cloudbaserc.json        # CloudBase 配置
```

---

## 🗄️ 数据库设计

### 集合列表

#### 1. `students` - 学生信息
```typescript
{
  _id: string;           // 文档ID
  username: string;      // 学号/用户名
  name: string;          // 姓名
  class: string;         // 班级
  createdAt: string;     // 创建时间
}
```

#### 2. `tasks` - 任务信息
```typescript
{
  _id: string;           // 文档ID
  title: string;         // 任务标题
  content: string;       // 任务内容（朗读文本）
  timeRange: [string, string];  // 开始和结束时间
  status: 'active' | 'draft' | 'archived';  // 任务状态
  createdAt: string;     // 创建时间
}
```

#### 3. `submissions` - 提交记录
```typescript
{
  _id: string;                    // 文档ID
  studentId: string;              // 学生ID
  studentName: string;            // 学生姓名
  taskId: string;                 // 任务ID
  taskTitle: string;              // 任务标题
  taskContent: string;            // 任务内容（用于AI评测）
  audioBase64: string;            // 录音Base64数据
  submittedAt: string;            // 提交时间
  status: '待审批' | '已通过' | '已退回';  // 审批状态
  
  // AI 评测相关
  evaluationStatus: 'pending' | 'evaluating' | 'completed' | 'failed';
  aiScore?: {
    accuracy: number;             // 准确度 (0-100)
    fluency: number;              // 流利度 (0-100)
    completeness: number;         // 完整度 (0-100)
  };
  aiFeedback?: string;            // AI 反馈建议
  
  // 教师审批相关
  teacherFeedback?: string;       // 教师反馈
  approvedAt?: string;            // 审批时间
}
```

---

## 🚀 快速开始

### 1. 安装依赖
```bash
npm install
```

### 2. 配置环境变量
创建 `.env.local` 文件：
```env
VITE_CLOUDBASE_ENV_ID=your-env-id
```

### 3. 启动开发服务器
```bash
npm run dev
```

### 4. 构建生产版本
```bash
npm run build
```

---

## 🎯 核心功能说明

### 1. AI 智能诊断

**触发方式**: 教师在"反馈审批"页面点击"AI诊断"按钮

**评测流程**:
1. 教师点击"AI诊断" → 触发云函数
2. 云函数调用腾讯云智聆口语评测 API
3. 传递参数：任务文本 + 学生录音
4. 接收评测结果：准确度、流利度、完整度
5. 生成 AI 反馈建议并保存到数据库
6. 页面自动刷新显示评测结果

**评分维度**:
- **准确度** (Accuracy): 发音准确性评分
- **流利度** (Fluency): 口语流利程度评分
- **完整度** (Completeness): 内容完整性评分

### 2. 录音与提交

**录音功能**:
- 支持浏览器原生录音 API
- 实时显示录音时长
- 支持试听和重录
- 音频格式：WebM/WAV

**提交流程**:
1. 学生选择任务
2. 点击录音按钮开始录制
3. 停止录音后可试听
4. 满意后点击提交
5. 自动跳转到"我的反馈"

### 3. 教师审批

**审批流程**:
1. 查看学生提交列表
2. 播放录音试听
3. 点击"AI诊断"获取评测结果
4. 查看 AI 评分和建议
5. 填写教师反馈
6. 点击"审批通过"或"退回"

**特色功能**:
- 表格内直接填写反馈
- 建议性验证（无反馈时提示但允许继续）
- 支持按任务筛选
- 一键导出 Excel 报告

### 4. 数据导出

**导出内容**:
- 学生基本信息（姓名、ID、班级）
- 任务信息（标题、内容）
- 提交时间
- AI 评测结果（准确度、流利度、完整度）
- AI 反馈
- 教师反馈
- 审批状态

**导出格式**: Excel (.xlsx)

---

## 🔐 权限与安全

### 数据库权限配置

所有集合的读写权限均已配置为：
```javascript
{
  "read": true,
  "write": true
}
```

**注意**: 生产环境建议配置更细粒度的权限规则。

### 用户认证

当前使用简单的 localStorage 模拟登录：
- 教师账号: `teacher` / 任意密码
- 学生账号: 任意用户名（非 `teacher`）

**生产环境建议**:
- 集成 CloudBase 身份验证
- 实现角色权限管理
- 添加 JWT Token 认证

---

## 🌐 部署指南

### CloudBase 静态托管部署

1. **构建项目**
```bash
npm run build
```

2. **部署到 CloudBase**
- 使用 CloudBase CLI 或控制台上传 `dist` 目录
- 或使用 AI 助手自动部署

3. **配置域名**
- 在 CloudBase 控制台绑定自定义域名
- 配置 SSL 证书

### 云函数部署

1. **进入云函数目录**
```bash
cd cloudfunctions/oral_evaluation
```

2. **安装依赖**
```bash
npm install
```

3. **部署云函数**
- 使用 CloudBase CLI: `cloudbase functions:deploy oral_evaluation`
- 或使用 AI 助手自动部署

---

## 📊 CloudBase 资源清单

### 数据库
- **类型**: NoSQL 文档数据库
- **集合数**: 3 个 (students, tasks, submissions)
- **权限**: 读写开放（开发环境）

### 云函数
- **函数名**: `oral_evaluation`
- **运行时**: Node.js 18
- **功能**: 调用腾讯云智聆口语评测 API

### 云存储
- **用途**: 存储音频文件（可选，当前使用 Base64）

### 静态托管
- **部署**: React SPA
- **访问**: HTTPS + CDN 加速

---

## 🛠️ 开发指南

### 添加新功能

1. **新增页面**: 在 `src/pages/` 下创建组件
2. **路由配置**: 在 `App.tsx` 中配置路由
3. **状态管理**: 在 `src/contexts/` 中添加 Context
4. **API 调用**: 在 `src/services/api.ts` 中封装

### 调试技巧

- 打开浏览器控制台查看日志
- 所有关键操作都有 `console.log` 输出
- 使用 React DevTools 检查组件状态

### 常见问题

**Q: 登录后页面空白？**  
A: 已修复，学生登录后自动跳转到"我的任务"页面。

**Q: Dialog 无法关闭？**  
A: 已修复，所有 Dialog 都添加了 `onCancel` 和 `onClose` 回调。

**Q: AI 诊断按钮无反应？**  
A: 检查云函数是否部署成功，查看控制台错误信息。

---

## 📝 更新日志

### v1.2.0 (2025-12-03)
- ✨ 新增 AI 诊断功能（教师手动触发）
- ✨ 新增 Excel 导出功能
- 🐛 修复学生登录后页面空白问题
- 🐛 修复 Dialog 无法关闭问题
- 🗑️ 删除学生提交时的自动评测
- 🧹 清理所有测试文档和临时代码

### v1.1.0 (2025-12-02)
- ✨ 完成教师端所有功能模块
- ✨ 完成学生端所有功能模块
- ✨ 集成腾讯云智聆口语评测
- 🗄️ 完成数据库结构设计

### v1.0.0 (2025-12-01)
- 🎉 项目初始化
- 🏗️ 基础架构搭建

---

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

### 开发规范
- 使用 TypeScript 编写代码
- 遵循 ESLint 规则
- 组件使用函数式编写
- 保持代码简洁清晰

---

## 📄 许可证

MIT License

---

## 💬 联系方式

如有问题或建议，欢迎通过以下方式联系：
- 提交 GitHub Issue
- 发送邮件至项目维护者

---

**感谢使用 EnglishMax！🎉**
