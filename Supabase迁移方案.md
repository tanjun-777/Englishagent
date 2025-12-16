# Supabase 数据库迁移方案

## 📋 迁移概述

将 **CloudBase NoSQL 数据库**迁移到 **Supabase PostgreSQL 数据库**,同时保持前端部署在 Vercel。

### 架构对比

```
现有架构: CloudBase (数据库 + 托管)
目标架构: Vercel (前端托管) + Supabase (PostgreSQL 数据库)
```

---

## 🔍 数据结构分析

根据当前CloudBase数据,我们有以下集合:

### 1. **users** 集合 (用户表)
- 字段: `_id`, `userId`, `username`, `password`, `name`, `email`, `role`, `status`, `createdAt`, `updatedAt`
- 记录数: 61条

### 2. **tasks** 集合 (任务表)
- 字段: `_id`, `_openid`, `title`, `content`, `status`, `timeRange[]`
- 记录数: 3条

### 3. **submissions** 集合 (提交记录表)
- 字段: `_id`, `_openid`, `studentId`, `studentName`, `taskId`, `taskTitle`, `taskContent`, `audioBase64`, `submittedAt`, `approvalStatus`, `aiFeedback`, `aiRawResult`, `status`, `evaluationStatus`
- 记录数: 233条

### 4. **students** 集合 (学生表)
- 记录数: 0条 (目前为空)

---

## 📐 Supabase 数据表设计

### 1. **users** 表

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(100) UNIQUE NOT NULL,
  username VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(100),
  email VARCHAR(255),
  role VARCHAR(20) DEFAULT 'student', -- 'student' | 'teacher' | 'admin'
  status VARCHAR(20) DEFAULT 'active', -- 'active' | 'inactive'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_users_user_id ON users(user_id);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);

-- 自动更新 updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

### 2. **tasks** 表

```sql
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  openid VARCHAR(255), -- 保留CloudBase字段
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'active',
  time_range JSONB, -- 存储数组 ["2025-12-07", "2025-12-10"]
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_time_range ON tasks USING GIN(time_range);

-- 自动更新 updated_at
CREATE TRIGGER update_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

### 3. **submissions** 表

```sql
CREATE TABLE submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  openid VARCHAR(255), -- 保留CloudBase字段
  student_id VARCHAR(100),
  student_name VARCHAR(100),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  task_title VARCHAR(255),
  task_content TEXT,
  audio_base64 TEXT, -- 存储Base64音频
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  approval_status VARCHAR(50), -- 'approved' | 'pending' | 'rejected'
  ai_feedback TEXT,
  ai_raw_result JSONB, -- 存储AI评测JSON结果
  status VARCHAR(50), -- '待审批' | '已通过' | '已退回'
  evaluation_status VARCHAR(50), -- 'pending' | 'completed' | 'failed'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_submissions_student_id ON submissions(student_id);
CREATE INDEX idx_submissions_task_id ON submissions(task_id);
CREATE INDEX idx_submissions_status ON submissions(status);
CREATE INDEX idx_submissions_approval_status ON submissions(approval_status);
CREATE INDEX idx_submissions_submitted_at ON submissions(submitted_at DESC);

-- 自动更新 updated_at
CREATE TRIGGER update_submissions_updated_at
  BEFORE UPDATE ON submissions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

### 4. **students** 表

```sql
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id VARCHAR(100) UNIQUE NOT NULL,
  student_name VARCHAR(100) NOT NULL,
  class_name VARCHAR(100),
  grade VARCHAR(50),
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_students_student_id ON students(student_id);
CREATE INDEX idx_students_class_name ON students(class_name);
CREATE INDEX idx_students_status ON students(status);

-- 自动更新 updated_at
CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON students
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

---

## 🔄 数据迁移脚本

### 准备工作

1. **导出CloudBase数据**
```javascript
// 使用CloudBase SDK导出数据
const cloudbase = require('@cloudbase/node-sdk');
const app = cloudbase.init({ env: 'your-env-id' });
const db = app.database();

async function exportData(collectionName) {
  const { data } = await db.collection(collectionName).get();
  return data;
}

// 导出所有集合
const users = await exportData('users');
const tasks = await exportData('tasks');
const submissions = await exportData('submissions');
const students = await exportData('students');
```

2. **转换数据格式**
```javascript
// 转换字段命名 (驼峰转下划线)
function toSnakeCase(data) {
  return data.map(item => ({
    user_id: item.userId,
    username: item.username,
    password: item.password,
    name: item.name,
    email: item.email,
    role: item.role,
    status: item.status,
    created_at: new Date(item.createdAt),
    updated_at: new Date(item.updatedAt),
  }));
}
```

3. **导入Supabase**
```javascript
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://your-project.supabase.co',
  'your-anon-key'
);

// 导入用户数据
const { data, error } = await supabase
  .from('users')
  .insert(convertedUsers);
```

---

## 🔧 前端代码修改

### 1. **安装Supabase客户端**

```bash
npm install @supabase/supabase-js
```

### 2. **创建Supabase配置文件**

```typescript
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);
```

### 3. **环境变量配置**

```env
# .env.production
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 4. **修改数据库查询**

**修改前 (CloudBase)**:
```typescript
const db = app.database();
const result = await db.collection('submissions').get();
```

**修改后 (Supabase)**:
```typescript
const { data, error } = await supabase
  .from('submissions')
  .select('*')
  .order('submitted_at', { ascending: false });
```

---

## 🚀 迁移步骤

### Phase 1: 准备阶段 (1-2天)

1. ✅ 注册Supabase账号
2. ✅ 创建Supabase项目
3. ✅ 在Supabase中创建表结构 (使用上面的SQL)
4. ✅ 导出CloudBase数据

### Phase 2: 数据迁移 (1天)

1. ✅ 转换数据格式
2. ✅ 导入用户数据到Supabase
3. ✅ 导入任务数据到Supabase
4. ✅ 导入提交记录到Supabase
5. ✅ 验证数据完整性

### Phase 3: 代码迁移 (2-3天)

1. ✅ 安装Supabase依赖
2. ✅ 修改数据库查询代码
3. ✅ 修改认证逻辑 (使用Supabase Auth)
4. ✅ 本地测试

### Phase 4: 部署上线 (1天)

1. ✅ 部署到Vercel
2. ✅ 配置环境变量
3. ✅ 测试生产环境
4. ✅ 切换DNS (如需要)

---

## 📊 对比分析

| 功能 | CloudBase | Supabase |
|------|-----------|----------|
| 数据库类型 | NoSQL (MongoDB) | PostgreSQL (关系型) |
| 实时数据 | ✅ 支持 | ✅ 支持 (更强) |
| 文件存储 | ✅ 云存储 | ✅ Storage |
| 认证 | ✅ 内置 | ✅ 内置 (更强) |
| API | ✅ SDK | ✅ REST + GraphQL |
| 价格 | 按量计费 | **免费套餐** (500MB数据) |
| 性能 | 良好 | **优秀** (PostgreSQL) |
| 开发体验 | 一般 | **极佳** (Prisma风格) |

---

## ⚠️ 注意事项

### 1. **字段映射**
- CloudBase的`_id`需要映射到Supabase的`id`
- CloudBase的`_openid`保留为`openid`字段
- 所有驼峰命名改为下划线命名

### 2. **数据类型转换**
- CloudBase的日期对象需要转换为PostgreSQL的`TIMESTAMP`
- CloudBase的数组字段使用PostgreSQL的`JSONB`存储

### 3. **认证迁移**
- CloudBase匿名登录 → Supabase匿名登录
- CloudBase自定义登录 → Supabase Email/Password

### 4. **Row Level Security (RLS)**
Supabase支持行级安全策略,可以实现更细粒度的权限控制:

```sql
-- 示例: 学生只能查看自己的提交记录
CREATE POLICY "Users can view own submissions"
  ON submissions
  FOR SELECT
  USING (student_id = auth.uid()::text);

-- 示例: 教师可以查看所有提交记录
CREATE POLICY "Teachers can view all submissions"
  ON submissions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'teacher'
    )
  );
```

---

## 💡 推荐工具

1. **数据迁移**: [Supabase CLI](https://supabase.com/docs/guides/cli)
2. **数据可视化**: [Supabase Studio](https://supabase.com/docs/guides/database)
3. **API测试**: [Postman](https://www.postman.com/)

---

## 🎯 总结

### ✅ 优势

1. **成本**: Supabase免费套餐足够开发和小规模使用
2. **性能**: PostgreSQL比MongoDB更适合关系型数据
3. **开发体验**: Supabase的API设计更现代化
4. **功能**: 支持实时订阅、Row Level Security等高级功能
5. **兼容性**: 完全兼容Vercel部署

### ⚠️ 需要注意

1. **学习曲线**: 需要熟悉PostgreSQL和Supabase API
2. **数据迁移**: 需要一次性迁移所有数据
3. **测试**: 充分测试确保数据完整性

---

**需要我帮您开始迁移吗?** 

我可以:
1. 生成完整的数据迁移脚本
2. 修改前端代码以使用Supabase
3. 配置Supabase项目
4. 提供详细的迁移指导

请告诉我您的选择! 🚀
