import React, { createContext, useState, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { app, ensureLogin } from '../utils/cloudbase';

// 定义学生的数据结构
export interface Student {
  _id?: string; // 数据库自动生成的 ID
  studentId: string; // 学号
  name: string;
  class: string;
  password: string;
}

interface StudentContextType {
  students: Student[];
  addStudent: (student: Omit<Student, '_id'>) => Promise<any>;
  updateStudent: (id: string, student: Partial<Student>) => Promise<any>;
  deleteStudent: (id: string) => Promise<any>;
  batchAddStudents: (students: Omit<Student, '_id'>[]) => Promise<any>;
  refetch: () => Promise<void>; // ⭐ 新增：手动刷新方法
  isLoading: boolean;
}

const StudentContext = createContext<StudentContextType>({
  students: [],
  addStudent: async () => ({}),
  updateStudent: async () => ({}),
  deleteStudent: async () => ({}),
  batchAddStudents: async () => ({}),
  refetch: async () => {}, // ⭐ 新增
  isLoading: true,
});

export const useStudents = () => {
  const context = useContext(StudentContext);
  return context;
};

// StudentProvider 组件
export const StudentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 1. 从云数据库加载学生列表（使用 users 集合，角色为 student）
  const fetchStudents = async () => {
    setIsLoading(true);
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      // ⭐ 优化：增加 limit 到 1000
      const result = await db.collection('users')
        .where({ role: 'student' })
        .limit(1000)
        .get();
      console.log('StudentContext - 加载学生列表成功:', result.data);
      setStudents(result.data || []);
    } catch (error) {
      console.error('StudentContext - 加载学生列表失败:', error);
      // 如果加载失败，使用空数组，不阻断应用
      setStudents([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  // 2. 添加学生到云数据库（使用 users 集合）
  const addStudent = async (student: Omit<Student, '_id'>) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      console.log('StudentContext - 准备添加学生:', student);
      // ⭐ 修复：统一使用 users 集合，添加 role 字段
      const userRecord = {
        username: student.studentId, // 学号作为用户名
        password: student.password,
        role: 'student',
        studentId: student.studentId,
        name: student.name,
        class: student.class
      };
      const result = await db.collection('users').add(userRecord);
      console.log('StudentContext - 添加学生成功:', result);
      // 刷新本地状态
      const newStudent = { _id: result.id, ...student };
      setStudents(prev => [newStudent, ...prev]);
      return result;
    } catch (error) {
      console.error('StudentContext - 添加学生失败:', error);
      throw error;
    }
  };

  // 3. 更新云数据库中的学生信息（使用 users 集合）
  const updateStudent = async (id: string, student: Partial<Student>) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      console.log('StudentContext - 准备更新学生:', { id, student });
      // ⭐ 修复：统一使用 users 集合，同步更新 username
      const updateData: any = { ...student };
      if (student.studentId) {
        updateData.username = student.studentId; // 同步更新用户名
      }
      const result = await db.collection('users').doc(id).update(updateData);
      console.log('StudentContext - 更新学生成功:', result);
      // 刷新本地状态
      setStudents(prev =>
        prev.map(s => (s._id === id ? { ...s, ...student } : s))
      );
      return result;
    } catch (error) {
      console.error('StudentContext - 更新学生失败:', error);
      throw error;
    }
  };

  // 4. 从云数据库删除学生（使用 users 集合）
  const deleteStudent = async (id: string) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      console.log('StudentContext - 准备删除学生:', id);
      // ⭐ 修复：统一使用 users 集合
      const result = await db.collection('users').doc(id).remove();
      console.log('StudentContext - 删除学生成功:', result);
      // 刷新本地状态
      setStudents(prev => prev.filter(s => s._id !== id));
      return result;
    } catch (error) {
      console.error('StudentContext - 删除学生失败:', error);
      throw error;
    }
  };

  // 5. 批量添加学生（用于Excel导入，使用 users 集合）
  const batchAddStudents = async (newStudents: Omit<Student, '_id'>[]) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      console.log(`StudentContext - 准备批量添加 ${newStudents.length} 个学生`);
      
      // ⭐ 修复：统一使用 users 集合，转换为 user 格式
      const userRecords = newStudents.map(student => ({
        username: student.studentId, // 学号作为用户名
        password: student.password,
        role: 'student',
        studentId: student.studentId,
        name: student.name,
        class: student.class
      }));
      
      // CloudBase 批量添加（每次最多添加 10 条）
      const batchSize = 10;
      const results = [];
      
      for (let i = 0; i < userRecords.length; i += batchSize) {
        const batch = userRecords.slice(i, i + batchSize);
        const promises = batch.map(user => db.collection('users').add(user));
        const batchResults = await Promise.all(promises);
        results.push(...batchResults);
      }
      
      console.log(`StudentContext - 批量添加成功，共添加 ${results.length} 个学生`);
      
      // 刷新本地状态
      const addedStudents = results.map((result, index) => ({
        _id: result.id,
        ...newStudents[index],
      }));
      setStudents(prev => [...addedStudents, ...prev]);
      
      return { success: true, count: results.length };
    } catch (error) {
      console.error('StudentContext - 批量添加学生失败:', error);
      throw error;
    }
  };

  return (
    <StudentContext.Provider 
      value={{ 
        students, 
        addStudent, 
        updateStudent, 
        deleteStudent, 
        batchAddStudents, 
        refetch: fetchStudents, // ⭐ 新增：导出刷新方法
        isLoading 
      }}
    >
      {children}
    </StudentContext.Provider>
  );
};
