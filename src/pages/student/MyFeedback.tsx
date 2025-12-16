import React, { useState, useRef } from 'react';
import { useSubmissions } from '../../contexts/SubmissionContext';
import { Tag, Card, Divider, Button } from 'tdesign-react';
import { PlayCircleIcon } from 'tdesign-icons-react';

// 本地定义 Submission 类型
interface Submission {
  _id?: string;
  studentId: string;
  studentName: string;
  taskId: string;
  taskTitle: string;
  taskContent: string;
  audioBase64: string | null;
  audioUrl?: string; // ⭐ 新增：云存储URL
  audioCloudPath?: string; // ⭐ 新增：云存储路径
  submittedAt: string;
  submissionStatus?: 'draft' | 'submitted';
  approvalStatus?: 'approved' | 'rejected' | null;
  status: '待审批' | '已通过' | '已退回';
  
  // 评测状态
  evaluationStatus?: 'pending' | 'evaluating' | 'completed' | 'failed';
  evaluationError?: string;
  
  aiRawResult?: any; // 原始评测结果（永不显示）
  aiFeedback?: string; // 格式化后的评测结果
  teacherFeedback?: string;
  
  // ⭐ 反馈模式（需求2新增）
  feedbackMode?: 'ai_only' | 'teacher_only' | 'both';
}

const MyFeedback: React.FC = () => {
  const { submissions, refetch } = useSubmissions();
  const safeSubmissions = submissions || [];
  
  // ⭐ 新增：音频播放状态管理
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  // ⭐ 新增：播放/暂停处理函数
  const handlePlayPause = (submissionId: string, audioUrl: string) => {
    if (playingId === submissionId) {
      // 暂停当前播放
      audioRef.current?.pause();
      setPlayingId(null);
    } else {
      // 播放新的音频
      if (audioRef.current) {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
        setPlayingId(submissionId);
      }
    }
  };
  
  // 从 localStorage 获取当前登录的学生信息
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const currentUsername = currentUser.username || currentUser.id; // ⭐ 优化：统一使用 username
  
  // ⭐ 优化：统一字段判断，只显示已提交的任务
  const studentSubmissions = safeSubmissions
    .filter(s => 
      s.studentId === currentUsername && // 统一使用 username 匹配
      s.status !== '草稿' // 排除草稿状态
    )
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  const getStatusTheme = (status: Submission['status']): 'success' | 'danger' | 'warning' | 'default' => {
    switch (status) {
      case '已通过': return 'success';
      case '已退回': return 'danger';
      case '待审批': return 'warning';
      default: return 'default';
    }
  };

  const getStatusText = (status: Submission['status']) => {
    switch (status) {
      case '已通过': return '✅ 已通过';
      case '已退回': return '❌ 已退回';
      case '待审批': return '⏳ 待审批';
      default: return status;
    }
  };

  return (
    <div>
      {/* ⭐ 隐藏的音频播放器（用于播放控制） */}
      <audio 
        ref={audioRef} 
        onEnded={() => setPlayingId(null)}
        style={{ display: 'none' }}
      />
      
      <div style={{ 
        marginBottom: 24,
        padding: '12px 16px',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 8,
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>📚 我的反馈</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ fontSize: 14, opacity: 0.9 }}>
            共 <strong style={{ fontSize: 18, marginLeft: 4 }}>{studentSubmissions.length}</strong> 条记录
          </div>
          {/* ⭐ 新增：刷新按钮 */}
          <Button
            theme="default"
            variant="outline"
            size="small"
            onClick={() => {
              refetch();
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
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: 20 }}>
        {studentSubmissions.map(sub => (
          <Card 
            key={sub._id}
            bordered
            hoverShadow
            style={{ borderRadius: 8 }}
          >
            {/* 卡片头部 */}
            <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#333' }}>
                {sub.taskTitle || '未命名任务'}
              </h3>
              <Tag theme={getStatusTheme(sub.status)} size="small">
                {getStatusText(sub.status)}
              </Tag>
            </div>

            {/* 提交时间 */}
            <div style={{ marginBottom: 12, fontSize: 13, color: '#666' }}>
              📅 提交时间：{sub.submittedAt ? new Date(sub.submittedAt).toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
              }) : '-'}
            </div>

            <Divider style={{ margin: '12px 0' }} />

            {/* ⭐ 新增：任务内容 */}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: '#059669' }}>
                📝 任务内容
              </div>
              <div style={{ 
                padding: 12,
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: 6,
                fontSize: 13,
                lineHeight: 1.6,
                color: '#065f46',
                whiteSpace: 'pre-wrap'
              }}>
                {sub.taskContent || '暂无内容'}
              </div>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            {/* ⭐ 音频播放按钮（使用 audioBase64） */}
            {sub.audioBase64 && (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: '#dc2626' }}>
                    🎤 我的录音
                  </div>
                  <Button
                    onClick={() => handlePlayPause(sub._id!, sub.audioBase64!)}
                    theme={playingId === sub._id ? 'default' : 'primary'}
                    variant="outline"
                    style={{
                      width: '100%',
                      height: 40,
                      fontSize: 14,
                      fontWeight: 500
                    }}
                  >
                    {playingId === sub._id ? '⏸️ 暂停' : '▶️ 播放'}
                  </Button>
                </div>
                <Divider style={{ margin: '12px 0' }} />
              </>
            )}

            {/* ⭐ AI评测结果（条件显示：需求2根据 feedbackMode 控制） */}
            {sub.approvalStatus === 'approved' && (sub.feedbackMode === 'ai_only' || sub.feedbackMode === 'both' || !sub.feedbackMode) && (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: '#0052d9' }}>
                    🤖 AI评测结果
                  </div>
                  
                  <div style={{ 
                    padding: 12,
                    background: '#f0f7ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: 6,
                    fontSize: 13,
                    lineHeight: 1.8,
                    color: '#1e40af',
                    whiteSpace: 'pre-wrap'
                  }}>
                    {sub.aiFeedback || '暂无评测结果'}
                  </div>
                </div>
                <Divider style={{ margin: '12px 0' }} />
              </>
            )}

            {/* ⭐ 教师反馈（审批通过后显示：需求2根据 feedbackMode 控制） */}
            {sub.approvalStatus === 'approved' && (sub.feedbackMode === 'teacher_only' || sub.feedbackMode === 'both' || !sub.feedbackMode) && (
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: '#7c3aed' }}>
                  👨‍🏫 教师反馈
                </div>
                {sub.teacherFeedback ? (
                  <div style={{ 
                    padding: 12,
                    background: '#f3e8ff',
                    border: '1px solid #e9d5ff',
                    borderRadius: 6,
                    fontSize: 13,
                    lineHeight: 1.6,
                    color: '#5b21b6',
                    whiteSpace: 'pre-wrap'
                  }}>
                    {sub.teacherFeedback}
                  </div>
                ) : (
                  <div style={{ 
                    padding: 12,
                    background: '#f5f5f5',
                    borderRadius: 6,
                    fontSize: 13,
                    color: '#999',
                    textAlign: 'center'
                  }}>
                    教师未填写反馈意见
                  </div>
                )}
              </div>
            )}

            {/* ⭐ 审批中提示 */}
            {sub.approvalStatus !== 'approved' && (
              <div style={{ 
                padding: 12,
                background: '#f5f5f5',
                borderRadius: 6,
                fontSize: 13,
                color: '#999',
                textAlign: 'center'
              }}>
                ⏳ 等待教师审批中...
              </div>
            )}
          </Card>
        ))}
        
        {studentSubmissions.length === 0 && (
          <div style={{ 
            gridColumn: '1 / -1',
            padding: 60,
            textAlign: 'center',
            color: '#999',
            fontSize: 15
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📝</div>
            <div>暂无已提交的作业反馈</div>
            <div style={{ fontSize: 13, marginTop: 8 }}>完成任务后，提交作业即可查看反馈</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyFeedback;
