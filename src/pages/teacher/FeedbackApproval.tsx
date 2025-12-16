
import React, { useState, useEffect, useRef } from 'react';
import { useSubmissions } from '../../contexts/SubmissionContext';
import { useTasks } from '../../contexts/TaskContext';
import { Table, Button, Tag, Input, MessagePlugin, Progress, DialogPlugin, Select, Radio, Space } from 'tdesign-react';
import { PlayCircleIcon, PauseCircleIcon } from 'tdesign-icons-react';
import { app } from '../../utils/cloudbase';

const { TextArea } = Input;
const { Option } = Select;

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
  status: '待审批' | '已通过' | '已退回';
  
  // 评测状态
  evaluationStatus?: 'pending' | 'evaluating' | 'completed' | 'failed';
  evaluationError?: string;
  
  aiScore?: { 
    accuracy: number;
    fluency: number;
    completeness: number;
  };
  aiFeedback?: string;
  teacherFeedback?: string;
}


const FeedbackApproval: React.FC = () => {
  const { submissions, updateSubmissionStatus, isLoading, refetch } = useSubmissions();
  const { tasks } = useTasks();
  
  // ⭐ 教师反馈状态管理（每条记录独立的反馈内容）
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  
  // ⭐ 反馈模式状态管理（需求2新增）
  const [feedbackModeMap, setFeedbackModeMap] = useState<Record<string, 'ai_only' | 'teacher_only' | 'both'>>({});
  
  // ⭐ 任务筛选状态
  const [selectedTaskId, setSelectedTaskId] = useState<string>('all');
  
  // ⭐ 音频播放器状态
  const [audioPlaying, setAudioPlaying] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // ⭐ 过滤并验证数据
  const safeSubmissions = React.useMemo(() => {
    if (!submissions || !Array.isArray(submissions)) {
      console.warn('FeedbackApproval - submissions 无效');
      return [];
    }
    
    // 📊 调试: 统计所有状态
    const statusCounts = submissions.reduce((acc, s) => {
      const status = s?.status || s?.approvalStatus || '无状态';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    console.log('📊 FeedbackApproval - 状态分布:', statusCounts);
    
    // 过滤出有效的待审批记录 (放宽条件，允许部分字段缺失)
    let valid = submissions.filter(s => {
      if (!s) {
        console.warn('FeedbackApproval - 发现 null/undefined 记录');
        return false;
      }
      if (!s._id) {
        console.warn('FeedbackApproval - 发现缺失 _id 的记录:', s);
        return false;
      }
      
      // ⚠️ 兼容性修改: 检查status或approvalStatus字段
      const recordStatus = s.status || s.approvalStatus || '';
      
      // 如果缺少学生信息，只记录警告，不直接过滤掉
      if (!s.studentId || !s.studentName) {
        console.warn('FeedbackApproval - 记录缺少学生信息:', { 
          _id: s._id, 
          status: recordStatus,
          hasStudentId: !!s.studentId, 
          hasStudentName: !!s.studentName 
        });
      }
      
      // ⭐ 只要有_id且状态为待审批，就保留
      return recordStatus === '待审批';
    });
    
    // ⭐ 根据选中的任务ID进行筛选
    if (selectedTaskId && selectedTaskId !== 'all') {
      valid = valid.filter(s => s.taskId === selectedTaskId);
    }
    
    console.log(`FeedbackApproval - 待审批记录: ${valid.length}/${submissions.length}`);
    return valid;
  }, [submissions, selectedTaskId]);

  // 监听提交记录变化
  useEffect(() => {
    console.log('FeedbackApproval - 提交记录更新:', submissions?.length || 0);
    console.log('FeedbackApproval - 待审批数量:', safeSubmissions.length);
    if (safeSubmissions.length > 0) {
      console.log('FeedbackApproval - 待审批详情:', safeSubmissions.map(s => ({
        _id: s._id,
        studentName: s.studentName,
        taskTitle: s.taskTitle,
        status: s.status
      })));
    }
  }, [submissions, safeSubmissions]);
  
  // ⭐ 清理音频播放器
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // ⭐ 更新教师反馈内容
  const handleFeedbackChange = (submissionId: string, value: string) => {
    try {
      if (!submissionId) {
        console.warn('handleFeedbackChange: submissionId is undefined');
        return;
      }
      setFeedbackMap(prev => ({
        ...prev,
        [submissionId]: value
      }));
    } catch (error) {
      console.error('handleFeedbackChange error:', error);
    }
  };

  // ⭐ 更新反馈模式（需求2新增）
  const handleFeedbackModeChange = (submissionId: string, mode: 'ai_only' | 'teacher_only' | 'both') => {
    try {
      console.log('🔄 反馈模式变更:', { submissionId, mode }); // 添加调试日志
      if (!submissionId) {
        console.warn('handleFeedbackModeChange: submissionId is undefined');
        return;
      }
      setFeedbackModeMap(prev => ({
        ...prev,
        [submissionId]: mode
      }));
      MessagePlugin.info(`已切换为：${mode === 'both' ? 'AI+教师反馈' : mode === 'ai_only' ? '仅AI反馈' : '仅教师反馈'}`, 1000); // 添加用户反馈
    } catch (error) {
      console.error('handleFeedbackModeChange error:', error);
    }
  };

  // ⭐ 审批流程（需求2：新增反馈模式选择）
  const handleApprove = (submission: Submission) => {
    console.log('🎯 审批按钮点击:', submission); // 添加调试日志
    if (!submission?._id) {
      MessagePlugin.error('提交记录无效');
      return;
    }

    const teacherFeedback = feedbackMap[submission._id]?.trim() || '';
    const feedbackMode = feedbackModeMap[submission._id] || 'both'; // 默认为 both
    
    console.log('📋 当前反馈状态:', { teacherFeedback, feedbackMode, feedbackModeMap }); // 添加调试日志
    
    // 根据反馈模式验证
    if (feedbackMode === 'teacher_only' && !teacherFeedback) {
      MessagePlugin.warning('您选择了"仅教师反馈"模式，但未填写教师反馈内容');
      return;
    }
    
    // 建议性验证：无反馈且选择了 both 模式时提示
    if (!teacherFeedback && feedbackMode === 'both') {
      const dialogInstance = DialogPlugin.confirm({
        header: '提示',
        body: '您选择了"AI反馈+教师反馈"模式，但未填写教师反馈。建议填写反馈后再审批。是否继续审批通过？',
        confirmBtn: '继续审批',
        cancelBtn: '返回填写',
        onConfirm: () => {
          confirmApproval(submission._id!, teacherFeedback, feedbackMode);
          dialogInstance.destroy();
        },
        onCancel: () => {
          dialogInstance.destroy();
        },
        onClose: () => {
          dialogInstance.destroy();
        }
      });
    } else {
      // 有反馈内容或选择了其他模式，直接弹确认框
      const modeText = 
        feedbackMode === 'ai_only' ? 'AI反馈' :
        feedbackMode === 'teacher_only' ? '教师反馈' :
        'AI反馈+教师反馈';
      
      const dialogInstance = DialogPlugin.confirm({
        header: '确认审批',
        body: `确认审批通过学生"${submission.studentName}"的作业吗？\n\n反馈模式：${modeText}\n\n学生将能看到对应的反馈内容。`,
        confirmBtn: '审批通过',
        cancelBtn: '取消',
        onConfirm: () => {
          confirmApproval(submission._id!, teacherFeedback, feedbackMode);
          dialogInstance.destroy();
        },
        onCancel: () => {
          dialogInstance.destroy();
        },
        onClose: () => {
          dialogInstance.destroy();
        }
      });
    }
  };

  // ⭐ 确认审批并提交（需求2：新增 feedbackMode 参数）
  const confirmApproval = async (submissionId: string, teacherFeedback: string, feedbackMode: 'ai_only' | 'teacher_only' | 'both') => {
    try {
      console.log('💾 更新提交状态...', { submissionId, teacherFeedback, feedbackMode });
      
      await updateSubmissionStatus(submissionId, '已通过', teacherFeedback, feedbackMode);
      
      const modeText = 
        feedbackMode === 'ai_only' ? 'AI评测结果' :
        feedbackMode === 'teacher_only' ? '教师反馈' :
        'AI评测结果和教师反馈';
      
      MessagePlugin.success(`审批通过成功！学生现在可以查看${modeText}。`);
      
      // 清空该条记录的反馈内容和模式选择
      setFeedbackMap(prev => {
        const newMap = { ...prev };
        delete newMap[submissionId];
        return newMap;
      });
      
      setFeedbackModeMap(prev => {
        const newMap = { ...prev };
        delete newMap[submissionId];
        return newMap;
      });
      
    } catch (error: any) {
      console.error('❌ 审批失败:', error);
      MessagePlugin.error(error.message || '审批失败，请重试');
    }
  };



  // ⭐ 退回操作
  const handleReject = (submission: Submission) => {
    if (!submission?._id) {
      MessagePlugin.error('提交记录无效');
      return;
    }

    const dialogInstance = DialogPlugin.confirm({
      header: '确认退回',
      body: `确认退回学生"${submission.studentName}"的作业吗？`,
      confirmBtn: '确认退回',
      cancelBtn: '取消',
      theme: 'warning',
      onConfirm: async () => {
        try {
          await updateSubmissionStatus(submission._id!, '已退回');
          MessagePlugin.info('已退回该作业');
          
          // 清空反馈内容
          setFeedbackMap(prev => {
            const newMap = { ...prev };
            delete newMap[submission._id!];
            return newMap;
          });
          dialogInstance.destroy();
        } catch (error) {
          MessagePlugin.error('操作失败，请稍后重试');
          dialogInstance.destroy();
        }
      },
      onCancel: () => {
        dialogInstance.destroy();
      },
      onClose: () => {
        dialogInstance.destroy();
      }
    });
  };


  // ⭐ 音频播放控制
  const toggleAudio = (submissionId: string, base64: string | null) => {
    if (!base64) {
      MessagePlugin.warning('该提交暂无音频文件');
      return;
    }
    
    // 如果正在播放同一个音频，则暂停
    if (audioPlaying === submissionId && audioRef.current) {
      audioRef.current.pause();
      setAudioPlaying(null);
      return;
    }
    
    // 停止之前的音频
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    
    // 创建新的音频对象
    const audio = new Audio(base64);
    audioRef.current = audio;
    
    // 音频事件监听
    audio.ontimeupdate = () => {
      const progress = (audio.currentTime / audio.duration) * 100;
      setAudioProgress(progress);
    };
    
    audio.onended = () => {
      setAudioPlaying(null);
      setAudioProgress(0);
    };
    
    audio.onerror = () => {
      MessagePlugin.error('音频播放失败');
      setAudioPlaying(null);
      setAudioProgress(0);
    };
    
    // 播放音频
    audio.play().then(() => {
      setAudioPlaying(submissionId);
    }).catch(() => {
      MessagePlugin.error('音频播放失败，请检查文件格式');
    });
  };

  // ⭐ 表格列定义（删除AI审批状态列）
  const columns = [
    { 
      colKey: 'studentName', 
      title: '学生姓名', 
      width: 100,
      fixed: 'left',
      cell: ({ row }: { row: Submission }) => row?.studentName || '-'
    },
    { 
      colKey: 'taskTitle', 
      title: '任务标题', 
      width: 150,
      cell: ({ row }: { row: Submission }) => row?.taskTitle || '-'
    },
    { 
      colKey: 'taskContent', 
      title: '任务内容', 
      width: 200,
      cell: ({ row }: { row: Submission }) => {
        if (!row) return '-';
        return (
          <div style={{ 
            maxHeight: 60, 
            overflow: 'hidden', 
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical' as any,
            lineHeight: '1.5',
            fontSize: 13,
            color: '#666'
          }} title={row.taskContent || ''}>
            {row.taskContent || '-'}
          </div>
        );
      }
    },
    { 
      colKey: 'submittedAt', 
      title: '提交时间',
      width: 150,
      cell: ({ row }: { row: Submission }) => {
        if (!row || !row.submittedAt) return '-';
        try {
          return new Date(row.submittedAt).toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
          });
        } catch {
          return '-';
        }
      }
    },
    {
      colKey: 'audio',
      title: '语音播放',
      width: 150,
      cell: ({ row }: { row: Submission }) => {
        if (!row._id) {
          return <span style={{ color: '#999', fontSize: 12 }}>-</span>;
        }
        const isPlaying = audioPlaying === row._id;
        
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {/* 播放按钮 */}
            <Button 
              variant="outline" 
              size="small"
              icon={isPlaying ? <PauseCircleIcon /> : <PlayCircleIcon />}
              onClick={() => toggleAudio(row._id!, row.audioBase64 || row.audioUrl)}
              disabled={!row.audioBase64 && !row.audioUrl}
              theme={isPlaying ? 'warning' : 'default'}
            >
              {isPlaying ? '暂停' : '播放'}
            </Button>
            
            {/* 播放进度条 */}
            {isPlaying && (
              <Progress 
                percentage={audioProgress} 
                theme="success" 
                size="small"
                strokeWidth={4}
              />
            )}
          </div>
        );
      },
    },
    {
      colKey: 'aiFeedback',
      title: 'AI反馈内容',
      width: 300,
      cell: ({ row }: { row: Submission }) => {
        if (!row || !row.aiFeedback) return <span style={{ color: '#999' }}>暂无评测结果</span>;
        return (
          <pre style={{ 
            maxHeight: 150, 
            overflow: 'auto', 
            fontSize: 11,
            lineHeight: '1.6',
            color: '#333',
            backgroundColor: '#f0f7ff',
            padding: 8,
            borderRadius: 4,
            margin: 0,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}>
            {row.aiFeedback}
          </pre>
        );
      }
    },
    {
      colKey: 'teacherFeedback',
      title: '✏️ 教师反馈',
      width: 250,
      cell: ({ row }: { row: Submission }) => {
        try {
          if (!row || !row._id) {
            return <span style={{ color: '#999', fontSize: 12 }}>-</span>;
          }
          
          const rowId = row._id;
          const currentValue = feedbackMap[rowId] ?? '';
          
          return (
            <textarea
              value={currentValue}
              onChange={(e) => {
                try {
                  const newValue = e.target.value || '';
                  if (rowId && newValue.length <= 500) {
                    handleFeedbackChange(rowId, newValue);
                  }
                } catch (err) {
                  console.error('textarea onChange error:', err);
                }
              }}
              placeholder="请填写教师反馈和建议..."
              rows={3}
              maxLength={500}
              style={{ 
                width: '100%',
                fontSize: 13,
                padding: '8px',
                border: '1px solid #dcdcdc',
                borderRadius: '3px',
                resize: 'vertical',
                fontFamily: 'inherit',
                lineHeight: 1.5
              }}
            />
          );
        } catch (error) {
          console.error('teacherFeedback cell render error:', error, row);
          return <span style={{ color: 'red', fontSize: 12 }}>渲染错误</span>;
        }
      }
    },
    {
      colKey: 'feedbackMode',
      title: '📋 反馈模式',
      width: 200,
      cell: ({ row }: { row: Submission }) => {
        try {
          if (!row || !row._id) {
            return <span style={{ color: '#999', fontSize: 12 }}>-</span>;
          }
          
          const rowId = row._id;
          const currentMode = feedbackModeMap[rowId] || 'both';
          
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', gap: 4 }}>
                <Button
                  size="small"
                  theme={currentMode === 'both' ? 'primary' : 'default'}
                  variant={currentMode === 'both' ? 'base' : 'outline'}
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log('📻 切换模式: both');
                    handleFeedbackModeChange(rowId, 'both');
                  }}
                >
                  AI+教师
                </Button>
                <Button
                  size="small"
                  theme={currentMode === 'ai_only' ? 'primary' : 'default'}
                  variant={currentMode === 'ai_only' ? 'base' : 'outline'}
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log('📻 切换模式: ai_only');
                    handleFeedbackModeChange(rowId, 'ai_only');
                  }}
                >
                  仅AI
                </Button>
                <Button
                  size="small"
                  theme={currentMode === 'teacher_only' ? 'primary' : 'default'}
                  variant={currentMode === 'teacher_only' ? 'base' : 'outline'}
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log('📻 切换模式: teacher_only');
                    handleFeedbackModeChange(rowId, 'teacher_only');
                  }}
                >
                  仅教师
                </Button>
              </div>
              <div style={{ fontSize: 11, color: '#999', lineHeight: 1.4 }}>
                {currentMode === 'both' && '学生可看到AI评测和教师反馈'}
                {currentMode === 'ai_only' && '学生仅看到AI评测结果'}
                {currentMode === 'teacher_only' && '学生仅看到教师反馈'}
              </div>
            </div>
          );
        } catch (error) {
          console.error('feedbackMode cell render error:', error, row);
          return <span style={{ color: 'red', fontSize: 12 }}>渲染错误</span>;
        }
      }
    },
    {
      colKey: 'operation',
      title: '操作',
      width: 150,
      fixed: 'right',
      cell: ({ row }: { row: Submission }) => {
        if (!row._id) {
          return <span style={{ color: '#999', fontSize: 12 }}>-</span>;
        }
        return (
          <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
            <Button 
              theme="primary" 
              size="small" 
              onClick={(e) => {
                e.stopPropagation();
                console.log('🔘 审批通过按钮点击'); // 添加调试日志
                handleApprove(row);
              }}
            >
              审批通过
            </Button>
            <Button 
              theme="danger" 
              variant="outline"
              size="small" 
              onClick={(e) => {
                e.stopPropagation();
                handleReject(row);
              }}
            >
              退回
            </Button>
          </div>
        );
      },
    },
  ];


  if (isLoading) {
    return <div style={{ padding: 40, textAlign: 'center' }}>加载中...</div>;
  }

  return (
    <div>
      <div style={{ 
        marginBottom: 16, 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        padding: '12px 16px',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 8,
        color: 'white'
      }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>📝 反馈审批</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ fontSize: 14 }}>
            待审批：<strong style={{ fontSize: 24, marginLeft: 8 }}>{safeSubmissions.length}</strong> 条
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

      {/* ⭐ 任务筛选下拉框 */}
      <div style={{
        marginBottom: 16,
        padding: '12px 16px',
        background: '#fff',
        border: '1px solid #e8e8e8',
        borderRadius: 6,
        display: 'flex',
        gap: 12,
        alignItems: 'center',
      }}>
        <span style={{ fontSize: 14, color: '#666', whiteSpace: 'nowrap' }}>筛选任务：</span>
        <Select
          value={selectedTaskId}
          onChange={(value) => setSelectedTaskId(value as string)}
          style={{ width: 320 }}
          placeholder="选择任务"
        >
          <Option value="all" label="全部任务" />
          {tasks.map(task => {
            // 统计该任务的待审批和已审批数量
            const taskSubmissions = submissions?.filter(s => s.taskId === task._id) || [];
            const pendingCount = taskSubmissions.filter(s => s.status === '待审批').length;
            const approvedCount = taskSubmissions.filter(s => (s.status || s.approvalStatus) === '已通过').length;
            
            return (
              <Option 
                key={task._id} 
                value={task._id!} 
                label={`${task.title} (${pendingCount}/${approvedCount})`}
              />
            );
          })}
        </Select>
        <span style={{ fontSize: 13, color: '#999' }}>
          当前显示: {safeSubmissions.length} 条待审批
        </span>
      </div>

      <div style={{ 
        marginBottom: 12, 
        padding: 12, 
        background: '#fffbeb', 
        border: '1px solid #fde68a',
        borderRadius: 6,
        fontSize: 13,
        color: '#92400e'
      }}>
        💡 <strong>使用提示：</strong>
        <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
          <li>在表格中填写教师反馈，并选择反馈模式</li>
          <li><strong>AI+教师</strong>：学生同时看到AI评测和教师反馈（推荐）</li>
          <li><strong>仅AI</strong>：学生仅看到AI评测结果</li>
          <li><strong>仅教师</strong>：学生仅看到教师反馈（需填写反馈）</li>
        </ul>
      </div>
      
      <Table
        rowKey={(record) => {
          try {
            return record?._id || `temp-${record?.studentId || 'unknown'}-${Date.now()}`;
          } catch {
            return `error-${Date.now()}-${Math.random()}`;
          }
        }}
        data={safeSubmissions}
        columns={columns}
        pagination={{ 
          total: safeSubmissions.length, 
          pageSize: 10,
          showJumper: true 
        }}
        empty="暂无待审批的作业"
        bordered
        stripe
        size="medium"
      />
    </div>
  );
};

export default FeedbackApproval;
