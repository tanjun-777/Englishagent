import React, { createContext, useState, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { app, ensureLogin } from '../utils/cloudbase';

// 定义提交记录的数据结构
export interface Submission {
  _id?: string; // 数据库自动生成的 ID
  studentId: string;
  studentName: string;
  taskId: string;
  taskTitle: string;
  taskContent: string; // ⭐ 新增：任务内容文本（用于异步评测）
  audioBase64: string | null;
  submittedAt: string;
  status: '待审批' | '已通过' | '已退回';
  
  // ⭐ 评测状态（异步评测新增）
  evaluationStatus?: 'pending' | 'evaluating' | 'completed' | 'failed';
  evaluationStartedAt?: string;
  evaluationCompletedAt?: string;
  evaluationFailedAt?: string;
  evaluationError?: string;
  
  // AI 评测结果
  aiScore?: { 
    accuracy: number;
    fluency: number;
    completeness: number;
  };
  aiFeedback?: string;
  
  // 教师反馈
  teacherFeedback?: string;
  
  // ⭐ 反馈模式（需求2新增）
  feedbackMode?: 'ai_only' | 'teacher_only' | 'both';
}

interface SubmissionContextType {
  submissions: Submission[];
  addSubmission: (submission: Omit<Submission, 'status'>) => Promise<any>;
  updateSubmissionStatus: (
    id: string, 
    status: Submission['status'], 
    feedback?: string,
    feedbackMode?: 'ai_only' | 'teacher_only' | 'both' // ⭐ 新增参数
  ) => Promise<any>;
  refetch: () => Promise<void>; // ⭐ 新增：手动刷新方法
  isLoading: boolean;
}

const SubmissionContext = createContext<SubmissionContextType>({
  submissions: [],
  addSubmission: async () => ({}),
  updateSubmissionStatus: async () => ({}),
  refetch: async () => {}, // ⭐ 新增
  isLoading: true,
});

export const useSubmissions = () => {
  const context = useContext(SubmissionContext);
  return context;
};

// SubmissionProvider 组件
export const SubmissionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // 1. 从云数据库加载提交记录
  const fetchSubmissions = async () => {
    setIsLoading(true);
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      // ⭐ 只使用普通查询，避免对 submittedAt 排序导致的非法 sort 错误；并排除体积巨大的 aiRawResult 字段
      const result: any = await db
        .collection('submissions')
        .field({
          aiRawResult: false,
        })
        .limit(1000)
        .get();
      console.log('SubmissionContext - 加载提交记录成功:', result);
      
      // ⭐ 如果服务端直接返回错误对象（如 DATABASE_REQUEST_FAILED），直接记录并退出
      if (result && result.code && !result.data) {
        console.error('SubmissionContext - 查询失败:', result);
        setSubmissions([]);
        return;
      }
      
      // ⭐ 兼容多种返回结构，尽最大可能从结果中提取数组数据
      let rawData: any[] = [];
      const maybeData = result?.data;
      
      if (Array.isArray(maybeData)) {
        rawData = maybeData;
      } else if (maybeData && Array.isArray(maybeData.list)) {
        rawData = maybeData.list;
      } else if (Array.isArray(result?.list)) {
        rawData = result.list;
      } else if (maybeData && Array.isArray(maybeData.records)) {
        rawData = maybeData.records;
      } else if (maybeData && Array.isArray(maybeData.data)) {
        rawData = maybeData.data;
      }
      
      if (!rawData || !Array.isArray(rawData)) {
        console.warn('SubmissionContext - 未找到数组类型的数据字段，原始结果:', result);
        setSubmissions([]);
        return;
      }
      
      // ⭐ 在前端按 submittedAt 进行排序（降序），避免服务端非法 sort
      rawData.sort((a, b) => {
        const t1 = a?.submittedAt ? new Date(a.submittedAt).getTime() : 0;
        const t2 = b?.submittedAt ? new Date(b.submittedAt).getTime() : 0;
        return t2 - t1;
      });
      
      console.log('SubmissionContext - 查询到记录数:', rawData.length);
      
      // ⭐ 过滤掉没有_id的无效记录
      const validData = rawData.filter(item => {
        if (!item._id) {
          console.warn('SubmissionContext - 发现无效记录（缺失_id）:', item);
          return false;
        }
        return true;
      });
      
      console.log(`SubmissionContext - 有效记录数: ${validData.length}/${rawData.length}`);
      setSubmissions(validData);
    } catch (error) {
      console.error('SubmissionContext - 加载提交记录失败:', error);
      // 如果加载失败，使用空数组，不阻断应用
      setSubmissions([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  // 2. 添加提交记录到云数据库（异步评测模式）
  const addSubmission = async (submission: Omit<Submission, 'status' | 'evaluationStatus'>) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      const db = app.database();
      
      // ⭐ 添加评测状态为 pending（等待评测）
      const submissionWithStatus = { 
        ...submission, 
        status: '待审批' as const,
        evaluationStatus: 'pending' as const, // 初始评测状态
        submittedAt: submission.submittedAt || new Date().toISOString(),
      };
      
      console.log('SubmissionContext - 准备添加提交记录（异步评测模式）:', {
        taskTitle: submissionWithStatus.taskTitle,
        taskContent: submissionWithStatus.taskContent,
        audioLength: submissionWithStatus.audioBase64?.length || 0,
        evaluationStatus: submissionWithStatus.evaluationStatus,
      });
      
      const result = await db.collection('submissions').add(submissionWithStatus);
      console.log('SubmissionContext - 添加提交记录成功:', result);
      
      // 刷新本地状态
      const newSubmission = { _id: result.id, ...submissionWithStatus };
      setSubmissions(prev => [newSubmission, ...prev]);
      console.log('SubmissionContext - 本地状态已更新');
      
      // ⭐ 返回记录ID，供后续触发异步评测使用
      return { ...result, submissionId: result.id };
    } catch (error) {
      console.error('SubmissionContext - 添加提交记录失败:', error);
      throw error;
    }
  };

  // 3. 更新云数据库中的提交状态（需求2：新增 feedbackMode 参数）
  const updateSubmissionStatus = async (
    id: string, 
    status: Submission['status'], 
    teacherFeedback?: string,
    feedbackMode?: 'ai_only' | 'teacher_only' | 'both' // ⭐ 新增参数
  ) => {
    try {
      // 确保用户已登录
      await ensureLogin();
      
      // ⭐ 根据 status 自动设置 approvalStatus（关键修复）
      let approvalStatus: 'approved' | 'rejected' | null = null;
      if (status === '已通过') {
        approvalStatus = 'approved';
      } else if (status === '已退回') {
        approvalStatus = 'rejected';
      }
      
      console.log('SubmissionContext - 更新提交状态:', { 
        id, 
        status, 
        approvalStatus, 
        hasTeacherFeedback: !!teacherFeedback,
        feedbackMode // ⭐ 新增日志
      });
      
      const db = app.database();
      const result = await db.collection('submissions').doc(id).update({
        status,
        teacherFeedback,
        approvalStatus, // ⭐ 关键字段：同步更新 approvalStatus
        feedbackMode: feedbackMode || 'both', // ⭐ 新增字段，默认为 both
      });
      
      console.log('SubmissionContext - 更新成功:', result);
      
      // ⭐ 刷新本地状态（包含 approvalStatus 和 feedbackMode）
      setSubmissions(prev =>
        prev.map(sub => 
          (sub._id === id 
            ? { ...sub, status, teacherFeedback, approvalStatus, feedbackMode: feedbackMode || 'both' } 
            : sub)
        )
      );
      return result;
    } catch (error) {
      console.error('更新提交状态失败:', error);
      throw error;
    }
  };

  return (
    <SubmissionContext.Provider value={{ submissions, addSubmission, updateSubmissionStatus, refetch: fetchSubmissions, isLoading }}>
      {children}
    </SubmissionContext.Provider>
  );
};
