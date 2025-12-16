
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTasks } from '../../contexts/TaskContext';
import { useSubmissions } from '../../contexts/SubmissionContext';
import { Card, Button, Tag, MessagePlugin } from 'tdesign-react';

// 本地定义 Task 类型（临时解决方案）
interface Task {
  _id?: string;
  title: string;
  content: string;
  timeRange: [string, string];
  status: string;
}

// 任务状态映射（英文 -> 中文）
const statusMap: Record<string, string> = {
  'active': '进行中',
  'draft': '草稿',
  'archived': '已归档'
};

const MyTasks: React.FC = () => {
  const { tasks, refetch: refetchTasks } = useTasks();
  const { submissions, isLoading, refetch: refetchSubmissions } = useSubmissions();
  const navigate = useNavigate();

  // ⭐ 修复：获取当前登录学生的信息
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const currentStudentId = currentUser.username || currentUser.id; // 统一使用 username

  useEffect(() => {
    console.log('MyTasks - 当前登录学生ID:', currentStudentId);
    console.log('MyTasks - 当前任务列表:', tasks);
    console.log('MyTasks - 提交记录:', submissions);
    console.log('MyTasks - 提交记录加载状态:', isLoading);
  }, [tasks, submissions, isLoading, currentStudentId]);

  const handlePractice = (taskId: string | undefined) => {
    console.log('准备跳转到练习页面，任务ID:', taskId);
    if (!taskId) {
      console.error('任务ID不存在');
      return;
    }
    navigate(`/student/practice/${taskId}`);
  };

  // ⭐ 修复：检查当前学生是否已提交该任务
  const getTaskSubmission = (taskId: string | undefined) => {
    if (!taskId || !submissions || !Array.isArray(submissions)) {
      console.log('MyTasks - getTaskSubmission 返回 null，原因：', {
        hasTaskId: !!taskId,
        hasSubmissions: !!submissions,
        isArray: Array.isArray(submissions)
      });
      return null;
    }
    // ⭐ 关键修复：只查找当前学生的提交记录
    const found = submissions.find(s => 
      s.taskId === taskId && 
      s.studentId === currentStudentId
    );
    console.log(`MyTasks - 任务 ${taskId} 的提交记录（当前学生 ${currentStudentId}）:`, found);
    return found;
  };

  // ⭐ 修复：筛选"进行中"的任务且当前学生未提交的任务
  const activeTasks = tasks.filter(task => {
    const submission = getTaskSubmission(task._id);
    // 必须是 active 状态，且当前学生没有提交记录
    return task.status === 'active' && !submission;
  });

  if (isLoading) {
    return <div style={{ padding: 40, textAlign: 'center' }}>加载中...</div>;
  }

  return (
    <div>
      {/* ⭐ 新增：页面顶部标题栏 + 刷新按钮 */}
      <div style={{ 
        marginBottom: 16,
        padding: '12px 16px',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 8,
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>📋 我的任务</h2>
        <Button
          theme="default"
          variant="outline"
          size="small"
          onClick={async () => {
            await Promise.all([refetchTasks(), refetchSubmissions()]);
            MessagePlugin.success('数据已刷新', 1000);
          }}
          style={{ 
            color: 'white', 
            borderColor: 'rgba(255,255,255,0.5)',
            backgroundColor: 'rgba(255,255,255,0.1)'
          }}
        >
          🔄 刷新
        </Button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 16 }}>
        {activeTasks.map(task => {
          const submission = getTaskSubmission(task._id);
          const isCompleted = !!submission;
          
          return (
            <Card
              key={task._id}
              style={{ width: 320 }}
              title={task.title}
              bordered
              hoverShadow
            >
              <div style={{ minHeight: 80, marginBottom: 16 }}>
                <p>{task.content}</p>
              </div>
              <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Tag theme="warning" variant="light">
                  截止时间：{task.timeRange && Array.isArray(task.timeRange) && task.timeRange.length >= 2 ? task.timeRange[1] : '未设置'}
                </Tag>
                <Tag theme="success" variant="light-outline">
                  {statusMap[task.status] || task.status}
                </Tag>
              </div>
              
              {/* 显示提交状态 */}
              {isCompleted && submission && (
                <div style={{ 
                  marginBottom: 12, 
                  padding: 8, 
                  background: '#f0f9ff', 
                  borderRadius: 4,
                  fontSize: 12
                }}>
                  <div style={{ color: '#1e40af', marginBottom: 4 }}>
                    ✓ 已提交 - {submission.status}
                  </div>
                  {submission.aiScore && (
                    <div style={{ color: '#64748b' }}>
                      AI评分: {submission.aiScore.accuracy.toFixed(0)}/{submission.aiScore.fluency.toFixed(0)}/{submission.aiScore.completeness.toFixed(0)}
                    </div>
                  )}
                </div>
              )}
              
              <div style={{ textAlign: 'right', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                {isCompleted ? (
                  <>
                    <Button 
                      theme="default" 
                      size="small"
                      variant="outline"
                      onClick={() => handlePractice(task._id)}
                    >
                      查看详情
                    </Button>
                    <Button 
                      theme="primary" 
                      size="small"
                      onClick={() => navigate('/student/my-feedback')}
                    >
                      查看反馈
                    </Button>
                  </>
                ) : (
                  <Button 
                    theme="primary" 
                    size="small"
                    onClick={() => handlePractice(task._id)}
                  >
                    去练习
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
        {activeTasks.length === 0 && (
            <p>暂无需要完成的任务。</p>
        )}
      </div>
    </div>
  );
};

export default MyTasks;
