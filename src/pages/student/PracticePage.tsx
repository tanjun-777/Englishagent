import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTasks } from '../../contexts/TaskContext';
import { useSubmissions } from '../../contexts/SubmissionContext';
import { Button, MessagePlugin, Loading } from 'tdesign-react';
import { SoundIcon, StopCircleIcon, PlayIcon, RefreshIcon } from 'tdesign-icons-react';
import { app } from '../../utils/cloudbase';
import { SOEEvaluator } from '../../utils/soeEvaluator';
import { formatEvaluationResult } from '../../utils/evaluationFormatter';

const PracticePage: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const { tasks } = useTasks();
  const { submissions, addSubmission } = useSubmissions();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // ⭐ 修复：获取当前登录学生的信息
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const currentStudentId = currentUser.username || currentUser.id; // 统一使用 username
  
  // ⭐ 修复：只显示当前学生未提交的任务
  const availableTasks = tasks.filter(t => {
    const submission = submissions?.find(s => 
      s.taskId === t._id && 
      s.studentId === currentStudentId
    );
    return !submission;
  });
  
  const task = availableTasks.find(t => t._id === taskId);

  // ⭐ 修复：检查当前学生是否已提交过此任务（安全检查）
  const existingSubmission = submissions && Array.isArray(submissions) 
    ? submissions.find(s => 
        s.taskId === taskId && 
        s.studentId === currentStudentId
      ) 
    : null;

  useEffect(() => {
    console.log('PracticePage mounted, taskId:', taskId);
    console.log('Current student ID:', currentStudentId);
    console.log('Available tasks:', tasks);
    console.log('Found task:', task);
    console.log('Existing submission (current student):', existingSubmission);
    
    // 给数据加载一些时间
    const timer = setTimeout(() => {
      setLoading(false);
    }, 500);
    
    return () => clearTimeout(timer);
  }, [taskId, tasks, task, existingSubmission, currentStudentId]);

  // ⭐ 新的状态管理
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecording, setHasRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [submissionStatus, setSubmissionStatus] = useState<'draft' | 'submitted'>('draft');
  const [evaluationResult, setEvaluationResult] = useState<any>(null); // 存储评测结果
  const [audioBase64, setAudioBase64] = useState<string>(''); // ⭐ 回退：使用base64存储
  
  const recordingTimerRef = useRef<number | null>(null);
  const soeEvaluatorRef = useRef<SOEEvaluator | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // 清理定时器
  const cleanupTimer = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      cleanupTimer();
      if (soeEvaluatorRef.current) {
        soeEvaluatorRef.current.destroy();
      }
    };
  }, []);

  // ⭐ 新的录音流程：腾讯云SDK评测 + MediaRecorder保存录音（base64）
  const startRecording = async () => {
    if (!task) {
      MessagePlugin.warning('任务不存在');
      return;
    }

    // ⭐ 验证参考文本不超过30个单词
    const wordCount = task.content.trim().split(/\s+/).length;
    if (wordCount > 30) {
      MessagePlugin.error(`参考文本超过30个单词限制（当前：${wordCount}个），无法评测`);
      return;
    }

    try {
      console.log('🎙️ 开始录音和实时评测...');
      console.log('📝 参考文本:', task.content);
      console.log('📊 单词数量:', wordCount);
      
      // 1. 获取麦克风权限
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // 2. 使用 MediaRecorder 保存录音（base64格式）
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, { 
        mimeType: 'audio/webm'
      });
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        console.log('🎙️ MediaRecorder 停止，转换为base64...');
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          
          // 转换为base64
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = reader.result as string;
            setAudioBase64(base64);
            console.log('✅ 录音已转换为base64, 长度:', base64.length);
          };
          reader.readAsDataURL(audioBlob);
        }
      };
      
      mediaRecorder.start(1000);
      mediaRecorderRef.current = mediaRecorder;
      console.log('✅ MediaRecorder 已启动');
      
      // 3. 初始化腾讯云 SOE 评测器
      const evaluator = new SOEEvaluator(task.content);
      
      const secretId = import.meta.env.VITE_TENCENT_SECRET_ID || '';
      const secretKey = import.meta.env.VITE_TENCENT_SECRET_KEY || '';
      const appId = import.meta.env.VITE_TENCENT_APP_ID || '';
      
      evaluator.setCredentials(secretId, secretKey, appId);
      
      evaluator.onStart = () => {
        console.log('✅ 腾讯云评测已开始');
      };
      
      evaluator.onProgress = (result: any) => {
        console.log('📊 实时评测中间结果:', result);
        console.log('📊 是否为最终结果:', result.final === 1);
      };
      
      evaluator.onComplete = (result: any) => {
        console.log('✅ 腾讯云评测完成');
        console.log('📊 【调试】原始结果完整数据:', JSON.stringify(result, null, 2));
        console.log('📊 【调试】final 标志:', result.final);
        
        // ⭐ 核心修复：只保存最终结果（final === 1）
        if (result.final === 1) {
          console.log('✅ 检测到最终结果，保存评测数据');
          console.log('📊 【调试】字段提取检查:', {
            'PronAccuracy': result.result?.PronAccuracy,
            'PronFluency': result.result?.PronFluency,
            'PronCompletion': result.result?.PronCompletion,
            'Words数量': result.result?.Words?.length,
          });
          
          // ⭐ 详细检查每个单词的数据
          if (result.result?.Words) {
            console.log('📝 【调试】逐词数据检查:');
            result.result.Words.forEach((word: any, idx: number) => {
              console.log(`  单词${idx + 1}: "${word.Word}"`, {
                'PronAccuracy': word.PronAccuracy,
                'MatchTag': word.MatchTag,
                'PhoneInfos长度': word.PhoneInfos?.length || 0,
                'PhoneInfos内容': word.PhoneInfos,
              });
            });
          }
          
          setEvaluationResult(result);
          setHasRecording(true);
          MessagePlugin.success('录音和评测完成！');
        } else {
          console.log('⏳ 仍在评测中，等待最终结果...');
        }
      };
      
      evaluator.onError = (error: any) => {
        console.error('❌ 评测错误:', error);
        MessagePlugin.error('评测失败: ' + (error.message || '未知错误'));
        setIsRecording(false);
        cleanupTimer();
        
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      };
      
      const initSuccess = evaluator.init();
      if (!initSuccess) {
        MessagePlugin.error('评测SDK初始化失败');
        if (mediaRecorderRef.current) {
          mediaRecorderRef.current.stop();
        }
        return;
      }
      
      const startSuccess = await evaluator.start();
      if (!startSuccess) {
        MessagePlugin.error('无法启动录音');
        if (mediaRecorderRef.current) {
          mediaRecorderRef.current.stop();
        }
        return;
      }
      
      soeEvaluatorRef.current = evaluator;
      setIsRecording(true);
      setRecordingTime(0);
      
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
      MessagePlugin.info('录音和评测开始');
      
    } catch (err: any) {
      console.error('❌ 录音启动失败:', err);
      MessagePlugin.error('无法启动录音: ' + (err.message || '未知错误'));
    }
  };

  // ⭐ 停止录音和评测
  const stopRecording = () => {
    if (soeEvaluatorRef.current && isRecording) {
      console.log('⏹️ 停止录音和评测...');
      soeEvaluatorRef.current.stop();
      
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      
      setIsRecording(false);
      cleanupTimer();
      
      MessagePlugin.success('录音结束，评测完成！');
    }
  };

  // ⭐ 重新录音
  const reRecord = () => {
    if (submissionStatus === 'submitted') {
      MessagePlugin.warning('已提交的作业不能重录！');
      return;
    }
    
    setEvaluationResult(null);
    setHasRecording(false);
    setRecordingTime(0);
    setAudioBase64('');
    audioChunksRef.current = [];
    
    if (soeEvaluatorRef.current) {
      soeEvaluatorRef.current.reset();
      soeEvaluatorRef.current = null;
    }
    
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current = null;
    }
    
    MessagePlugin.info('已清除录音，可重新录制');
  };

  // ⭐ 播放录音
  const playAudio = () => {
    if (audioBase64) {
      const audio = new Audio(audioBase64);
      audio.play();
    } else {
      MessagePlugin.warning('暂无录音数据');
    }
  };

  // ⭐ 提交作业
  const handleSubmit = async () => {
    if (!task) {
      MessagePlugin.warning('任务不存在');
      return;
    }

    if (!hasRecording || !evaluationResult) {
      MessagePlugin.warning('请先完成录音和评测');
      return;
    }

    if (!audioBase64) {
      MessagePlugin.warning('录音数据丢失，请重新录制');
      return;
    }

    if (submissionStatus === 'submitted') {
      MessagePlugin.warning('该作业已提交');
      return;
    }

    setSubmitting(true);

    try {
      console.log('📤 开始提交作业...');

      const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
      const studentId = currentUser.username || 'student001';
      const studentName = currentUser.name || '模拟学生';

      const formattedFeedback = formatEvaluationResult(evaluationResult);

      await addSubmission({
        studentId,
        studentName,
        taskId: task._id!,
        taskTitle: task.title,
        taskContent: task.content,
        
        audioBase64, // 使用base64存储
        audioUrl: null,
        audioCloudPath: null,
        
        aiRawResult: evaluationResult,
        aiFeedback: formattedFeedback,
        evaluationStatus: 'completed',
        
        submissionStatus: 'submitted',
        approvalStatus: null,
        submittedAt: new Date().toISOString(),
      });

      setSubmissionStatus('submitted');
      setSubmitting(false);

      MessagePlugin.success('作业提交成功！', 3000);

      setTimeout(() => {
        navigate('/student/my-feedback');
      }, 1000);

    } catch (error: any) {
      setSubmitting(false);
      console.error('❌ 提交失败:', error);
      MessagePlugin.error('提交失败：' + (error.message || '未知错误'));
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <Loading text="正在加载任务..." size="large" />
      </div>
    );
  }

  if (!task) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <h3>任务不存在或已完成</h3>
        <p style={{ color: '#888', margin: '16px 0' }}>任务ID: {taskId}</p>
        <p style={{ color: '#888', marginBottom: 16 }}>当前未完成任务数: {availableTasks.length}</p>
        {existingSubmission && (
          <p style={{ color: '#0052d9', fontSize: 14 }}>✅ 此任务已提交，请到"我的反馈"查看</p>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16 }}>
          <Button onClick={() => navigate('/student/my-tasks')}>返回任务列表</Button>
          {existingSubmission && (
            <Button theme="primary" onClick={() => navigate('/student/my-feedback')}>查看反馈</Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ 
        background: '#fff', 
        padding: 24, 
        borderRadius: 8, 
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)' 
      }}>
        <h2 style={{ marginBottom: 16 }}>练习任务：{task.title}</h2>
        <p style={{ marginBottom: 24, fontSize: 16, lineHeight: 1.8, color: '#333' }}>
          {task.content}
        </p>
        
        {/* 如果已提交，显示提交状态 */}
        {existingSubmission && (
          <div style={{
            background: '#f0f9ff',
            border: '1px solid #bfdbfe',
            borderRadius: 8,
            padding: 16,
            marginBottom: 24
          }}>
            <h4 style={{ color: '#1e40af', marginBottom: 8 }}>✓ 您已提交此任务</h4>
            <p style={{ color: '#1e40af', marginBottom: 8 }}>
              提交时间：{new Date(existingSubmission.submittedAt).toLocaleString()}
            </p>
            <p style={{ color: '#1e40af', marginBottom: 8 }}>
              审批状态：<strong>{existingSubmission.status}</strong>
            </p>
            {existingSubmission.aiScore && (
              <p style={{ color: '#1e40af' }}>
                AI评分：准确 {existingSubmission.aiScore.accuracy.toFixed(1)} / 
                流利 {existingSubmission.aiScore.fluency.toFixed(1)} / 
                完整 {existingSubmission.aiScore.completeness.toFixed(1)}
              </p>
            )}
            <div style={{ marginTop: 12 }}>
              <Button 
                theme="primary" 
                variant="outline" 
                size="small"
                onClick={() => navigate('/student/my-feedback')}
                style={{ marginRight: 8 }}
              >
                查看反馈
              </Button>
              <Button 
                theme="default" 
                variant="outline" 
                size="small"
                onClick={() => navigate('/student/my-tasks')}
              >
                返回任务列表
              </Button>
            </div>
          </div>
        )}
        
        <div style={{ 
          border: '1px solid #e8e8e8', 
          borderRadius: 8, 
          padding: 32, 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          gap: 16,
          background: '#fafafa'
        }}>
          <SoundIcon size="2.5em" color={isRecording ? '#e34d59' : '#0052d9'} />
          
          <p style={{ fontSize: 16, fontWeight: 500 }}>
            {isRecording 
              ? `🎙️ 正在录音和评测... (${recordingTime}秒)` 
              : (hasRecording 
                ? '✅ 录音和评测完成！' 
                : '点击下方按钮开始录音和评测'
              )
            }
          </p>

          {/* 录音时长显示 */}
          {hasRecording && !isRecording && (
            <div style={{ 
              marginTop: 8, 
              padding: 12, 
              background: '#e6f4ff', 
              borderRadius: 8,
              width: '100%',
              maxWidth: 400,
              textAlign: 'center'
            }}>
              <p style={{ fontSize: 14, color: '#0052d9', margin: 0 }}>
                📊 录音时长：{recordingTime} 秒
              </p>
              <p style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                ✅ 评测已完成（结果已保存，不对学生显示）
              </p>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
            {submissionStatus === 'draft' && (
              <>
                <Button 
                  shape="circle" 
                  theme="primary" 
                  icon={<SoundIcon />} 
                  onClick={startRecording} 
                  disabled={isRecording || hasRecording} 
                  size="large"
                  title="开始录音"
                />
                <Button 
                  shape="circle" 
                  theme="danger" 
                  icon={<StopCircleIcon />} 
                  onClick={stopRecording} 
                  disabled={!isRecording} 
                  size="large"
                  title="录音结束"
                />
                <Button 
                  shape="circle" 
                  icon={<PlayIcon />} 
                  onClick={playAudio} 
                  disabled={!hasRecording || isRecording} 
                  size="large"
                  title="播放录音（暂不可用）"
                />
                <Button 
                  shape="circle" 
                  theme="warning"
                  icon={<RefreshIcon />} 
                  onClick={reRecord} 
                  disabled={!hasRecording || isRecording} 
                  size="large"
                  title="重新录音"
                />
              </>
            )}
            
            {submissionStatus === 'submitted' && (
              <div style={{ 
                padding: 16, 
                background: '#f0f9ff', 
                borderRadius: 8,
                textAlign: 'center',
                width: '100%'
              }}>
                <p style={{ fontSize: 16, color: '#0052d9', fontWeight: 500 }}>
                  ✅ 已提交，等待教师审批
                </p>
              </div>
            )}
          </div>
        </div>
        
        <div style={{ marginTop: 32, textAlign: 'center', display: 'flex', gap: 16, justifyContent: 'center' }}>
          <Button 
            size="large" 
            onClick={() => navigate('/student/my-tasks')}
            variant="outline"
          >
            返回列表
          </Button>
          {submissionStatus === 'draft' && (
            <Button 
              size="large" 
              onClick={handleSubmit} 
              theme="success" 
              disabled={!hasRecording || isRecording || submitting}
              loading={submitting}
            >
              {submitting ? '提交中...' : '提交作业'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PracticePage;
