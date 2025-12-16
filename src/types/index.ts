// 定义任务的数据结构
export interface Task {
  _id?: string; // 数据库自动生成的 ID
  title: string;
  content: string;
  timeRange: [string, string];
  status: string;
}

// 定义提交记录的数据结构
export interface Submission {
  _id?: string; // 数据库自动生成的 ID
  studentId: string;
  studentName: string;
  taskId: string;
  taskTitle: string;
  audioBase64: string | null;
  submittedAt: string;
  status: '待审批' | '已通过' | '已退回';
  aiScore?: { 
    accuracy: number;
    fluency: number;
    completeness: number;
  };
  aiFeedback?: string;
  teacherFeedback?: string;
}
