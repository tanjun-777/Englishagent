import React, { createContext, useState, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { app, ensureLogin } from '../utils/cloudbase';

// 定义任务的数据结构
export interface Task {
  _id?: string; // 数据库自动生成的 ID
  title: string;
  content: string;
  timeRange: [string, string];
  status: string;
}

interface TaskContextType {
  tasks: Task[];
  addTask: (task: Omit<Task, 'status'>) => Promise<any>;
  deleteTask: (id: string) => Promise<any>;
  refetch: () => Promise<void>; // ⭐ 新增：手动刷新方法
  isLoading: boolean;
}

const TaskContext = createContext<TaskContextType>({
  tasks: [],
  addTask: async () => ({}),
  deleteTask: async () => ({}),
  refetch: async () => {}, // ⭐ 新增
  isLoading: true,
});

export const useTasks = () => {
  const context = useContext(TaskContext);
  return context;
};

// TaskProvider 组件
export const TaskProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 1. 从云数据库加载任务列表
  const fetchTasks = async () => {
    setIsLoading(true);
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      // ⭐ 优化：增加 limit 到 1000
      const result = await db.collection('tasks').limit(1000).get();
      setTasks(result.data);
    } catch (error) {
      console.error('加载任务失败:', error);
      // 如果加载失败，使用空数组，不阻断应用
      setTasks([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  // 2. 添加任务到云数据库
  const addTask = async (task: Omit<Task, 'status'>) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      // ⭐ 修复：统一使用英文状态 'active'
      const taskWithStatus = { ...task, status: 'active' };
      const result = await db.collection('tasks').add(taskWithStatus);
      // 刷新本地状态
      setTasks(prevTasks => [{ _id: result.id, ...taskWithStatus }, ...prevTasks]);
      return result;
    } catch (error) {
      console.error('添加任务失败:', error);
      throw error;
    }
  };

  // 3. 从云数据库删除任务
  const deleteTask = async (id: string) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      const result = await db.collection('tasks').doc(id).remove();
      // 刷新本地状态
      setTasks(prevTasks => prevTasks.filter(task => task._id !== id));
      return result;
    } catch (error) {
      console.error('删除任务失败:', error);
      throw error;
    }
  };

  return (
    <TaskContext.Provider value={{ tasks, addTask, deleteTask, refetch: fetchTasks, isLoading }}>
      {children}
    </TaskContext.Provider>
  );
};
