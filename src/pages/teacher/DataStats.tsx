import React, { useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { useSubmissions } from '../../contexts/SubmissionContext';
import { useTasks } from '../../contexts/TaskContext';
import { useStudents } from '../../contexts/StudentContext';
import { Table, Button, MessagePlugin, Select } from 'tdesign-react';
import { DownloadIcon } from 'tdesign-icons-react';
import * as XLSX from 'xlsx';

const { Option } = Select;

const DataStats: React.FC = () => {
  const { submissions, refetch: refetchSubmissions } = useSubmissions();
  const { tasks, refetch: refetchTasks } = useTasks();
  const { students, refetch: refetchStudents } = useStudents();
  
  // 确保 submissions 存在，否则使用空数组
  const safeSubmissions = submissions || [];
  
  // 📊 调试: 输出数据状态
  React.useEffect(() => {
    console.log('📊 DataStats - 提交记录总数:', safeSubmissions.length);
    if (safeSubmissions.length > 0) {
      const statusCounts = safeSubmissions.reduce((acc, s) => {
        const status = s?.status || s?.approvalStatus || '无状态';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      console.log('📊 DataStats - 状态分布:', statusCounts);
    }
  }, [safeSubmissions]);
  
  // ⭐ 任务筛选状态（用于饼图和班级完成情况）
  const [selectedTaskId, setSelectedTaskId] = useState<string>(tasks[0]?._id || '');
  
  // ⭐ 导出功能的任务筛选状态
  const [exportTaskId, setExportTaskId] = useState<string>(tasks[0]?._id || '');

  // ⭐ 获取选中任务的未完成学生名单
  const getUncompletedStudents = (taskId: string) => {
    // 获取所有学生
    const allStudents = students || [];
    
    // 获取已提交该任务的学生ID
    const submittedStudentIds = new Set(
      safeSubmissions
        .filter(sub => sub.taskId === taskId)
        .map(sub => sub.studentId)
    );
    
    // 过滤出未提交该任务的学生
    const uncompletedStudents = allStudents.filter(
      student => !submittedStudentIds.has(student.studentId)
    );
    
    return uncompletedStudents;
  };

  // ⭐ 获取选中任务的班级完成情况（按班级分组）
  const getTaskClassStats = (taskId: string) => {
    const classMap = new Map<string, {
      className: string;
      total: number;
      completed: number;
    }>();

    // 统计该任务的提交情况
    safeSubmissions
      .filter(sub => sub.taskId === taskId)
      .forEach(sub => {
        const className = sub.studentId.includes('-') 
          ? sub.studentId.split('-')[0] 
          : '默认班级';
        
        if (!classMap.has(className)) {
          classMap.set(className, {
            className,
            total: 0,
            completed: 0,
          });
        }
        
        const classData = classMap.get(className)!;
        classData.total += 1;
        // ⚠️ 兼容性修改: 检查status或approvalStatus字段
        if ((sub.status || sub.approvalStatus) === '已通过') {
          classData.completed += 1;
        }
      });

    return Array.from(classMap.values());
  };

  // 按班级导出学生个人数据（保持原有的全局统计功能）
  const handleExportClassStudentStats = (className: string) => {
    const classSubmissions = safeSubmissions.filter(sub => {
      const subClassName = sub.studentId.includes('-') 
        ? sub.studentId.split('-')[0] 
        : '默认班级';
      return subClassName === className;
    });

    const studentMap = new Map<string, { 
      studentName: string; 
      total: number; 
      passed: number; 
      pending: number; 
      rejected: number;
      avgScore: number;
    }>();

    classSubmissions.forEach(sub => {
      if (!studentMap.has(sub.studentId)) {
        studentMap.set(sub.studentId, {
          studentName: sub.studentName,
          total: 0,
          passed: 0,
          pending: 0,
          rejected: 0,
          avgScore: 0
        });
      }
      
      const stats = studentMap.get(sub.studentId)!;
      stats.total += 1;
      
      // ⚠️ 兼容性修改: 检查status或approvalStatus字段
      const recordStatus = sub.status || sub.approvalStatus || '';
      if (recordStatus === '已通过') stats.passed += 1;
      else if (recordStatus === '待审批') stats.pending += 1;
      else if (recordStatus === '已退回') stats.rejected += 1;
      
      if (sub.aiScore) {
        const score = (sub.aiScore.accuracy + sub.aiScore.fluency + sub.aiScore.completeness) / 3;
        stats.avgScore = (stats.avgScore * (stats.total - 1) + score) / stats.total;
      }
    });

    const exportData = Array.from(studentMap.values()).map(stats => ({
      '学生姓名': stats.studentName,
      '学生ID': [...studentMap.keys()].find(id => studentMap.get(id)?.studentName === stats.studentName) || '-',
      '总提交数': stats.total,
      '已通过': stats.passed,
      '待审批': stats.pending,
      '已退回': stats.rejected,
      '平均分': stats.avgScore > 0 ? stats.avgScore.toFixed(1) : '-',
      '通过率': stats.total > 0 ? `${((stats.passed / stats.total) * 100).toFixed(1)}%` : '-',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `${className}-学生数据`);
    XLSX.writeFile(workbook, `${className}_学生数据统计_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.xlsx`);
    MessagePlugin.success(`${className} 学生数据统计导出成功！`);
  };

  // ⭐ 格式化 AI 反馈为可读文本（包含完整的口语测评结果）
  const formatAIFeedback = (aiFeedback: string | undefined): string => {
    if (!aiFeedback) return '暂无AI评测结果';
    
    try {
      const feedback = JSON.parse(aiFeedback);
      
      let result = '=== 口语测评结果 ===\n\n';
      
      // 综合评分信息
      if (feedback.PronAccuracy !== undefined) {
        result += `📊 综合评分: ${feedback.PronAccuracy}\n`;
      }
      if (feedback.PronFluency !== undefined) {
        result += `💬 流畅度: ${feedback.PronFluency}\n`;
      }
      if (feedback.PronCompletion !== undefined) {
        result += `✅ 完整度: ${feedback.PronCompletion}\n`;
      }
      
      // 单词级别错误详情
      if (feedback.Words && feedback.Words.length > 0) {
        result += '\n=== 单词详细评测 ===\n\n';
        feedback.Words.forEach((word: any, index: number) => {
          result += `${index + 1}. "${word.Word}" - 分数: ${word.PronAccuracy}\n`;
          
          // 错误类型标记
          const errors = [];
          if (word.MatchTag === 0) errors.push('✓ 正确');
          if (word.MatchTag === 1) errors.push('✗ 错读');
          if (word.MatchTag === 2) errors.push('⊗ 遗漏');
          if (word.MatchTag === 3) errors.push('↻ 重复');
          if (word.MatchTag === 4) errors.push('+ 插入');
          if (word.MatchTag === 5) errors.push('⚠ 口误');
          
          if (errors.length > 0) {
            result += `   状态: ${errors.join(', ')}\n`;
          }
          
          // 音素级别错误
          if (word.PhoneInfos && word.PhoneInfos.length > 0) {
            const phoneErrors = word.PhoneInfos.filter((p: any) => 
              p.DetectedStress === false || 
              p.MatchTag !== 0
            );
            
            if (phoneErrors.length > 0) {
              result += '   音素问题:\n';
              phoneErrors.forEach((phone: any) => {
                result += `     - [${phone.Phone}] `;
                if (phone.DetectedStress === false) result += '重音错误 ';
                if (phone.MatchTag === 1) result += '发音偏差';
                result += '\n';
              });
            }
          }
          result += '\n';
        });
      }
      
      // 建议信息
      if (feedback.SuggestedScore !== undefined) {
        result += `\n💡 建议评分: ${feedback.SuggestedScore}\n`;
      }
      
      return result;
    } catch (error) {
      // 如果不是 JSON 格式，直接返回原文
      return aiFeedback;
    }
  };

  // ⭐ 按任务导出审批通过记录（AI反馈格式化）
  const handleExportApprovedByTask = () => {
    const task = tasks.find(t => t._id === exportTaskId);
    if (!task) {
      MessagePlugin.warning('请先选择任务');
      return;
    }

    const approvedSubmissions = safeSubmissions.filter(
      sub => sub.taskId === exportTaskId && (sub.status || sub.approvalStatus) === '已通过'
    );

    if (approvedSubmissions.length === 0) {
      MessagePlugin.warning('该任务暂无审批通过记录');
      return;
    }

    const exportData = approvedSubmissions.map((sub, index) => ({
      '序号': index + 1,
      '学生姓名': sub.studentName,
      '学生ID': sub.studentId,
      '任务标题': sub.taskTitle,
      '任务内容': sub.taskContent,
      '提交时间': new Date(sub.submittedAt).toLocaleString('zh-CN'),
      'AI准确度': sub.aiScore?.accuracy || '-',
      'AI流畅度': sub.aiScore?.fluency || '-',
      'AI完整度': sub.aiScore?.completeness || '-',
      'AI反馈': formatAIFeedback(sub.aiFeedback),
      '教师反馈': sub.teacherFeedback || '-',
      '反馈模式': sub.feedbackMode === 'both' ? 'AI+教师' : 
                  sub.feedbackMode === 'ai_only' ? '仅AI' : 
                  sub.feedbackMode === 'teacher_only' ? '仅教师' : '-',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    worksheet['!cols'] = [
      { wch: 6 }, { wch: 12 }, { wch: 15 }, { wch: 20 }, { wch: 40 },
      { wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 10 },
      { wch: 80 }, { wch: 40 }, { wch: 12 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '审批通过记录');
    XLSX.writeFile(workbook, `${task.title}_审批通过记录_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.xlsx`);
    MessagePlugin.success(`成功导出 ${approvedSubmissions.length} 条审批通过记录！`);
  };


  // ⭐ 根据选中任务动态生成饼图
  const getPieOption = () => {
    if (!selectedTaskId) {
      return {
        title: { text: '任务完成情况', left: 'center' },
        series: [{ type: 'pie', data: [] }]
      };
    }

    const taskSubmissions = safeSubmissions.filter(s => s.taskId === selectedTaskId);
    // ⚠️ 兼容性修改: 检查status或approvalStatus字段
    const passedCount = taskSubmissions.filter(s => (s.status || s.approvalStatus) === '已通过').length;
    const pendingCount = taskSubmissions.filter(s => (s.status || s.approvalStatus) === '待审批').length;
    const rejectedCount = taskSubmissions.filter(s => (s.status || s.approvalStatus) === '已退回').length;

    const selectedTask = tasks.find(t => t._id === selectedTaskId);
    const taskTitle = selectedTask?.title || '未知任务';

    return {
        title: {
            text: `${taskTitle} - 完成情况`,
            left: 'center'
        },
        tooltip: {
            trigger: 'item',
            formatter: '{a} <br/>{b}: {c} ({d}%)'
        },
        legend: {
            orient: 'vertical',
            left: 'left',
        },
        series: [
            {
                name: '任务状态',
                type: 'pie',
                radius: '50%',
                data: [
                    { value: passedCount, name: '已通过', itemStyle: { color: '#52c41a' } },
                    { value: pendingCount, name: '待审批', itemStyle: { color: '#faad14' } },
                    { value: rejectedCount, name: '已退回', itemStyle: { color: '#f5222d' } },
                ],
                emphasis: {
                    itemStyle: {
                        shadowBlur: 10,
                        shadowOffsetX: 0,
                        shadowColor: 'rgba(0, 0, 0, 0.5)'
                    }
                }
            }
        ]
    };
  };

  // ⭐ 获取所有班级数据（用于底部的班级学生个人数据统计）
  const getAllClassStats = () => {
    const classMap = new Map<string, {
      className: string;
      students: Set<string>;
    }>();

    safeSubmissions.forEach(sub => {
      const className = sub.studentId.includes('-') 
        ? sub.studentId.split('-')[0] 
        : '默认班级';
      
      if (!classMap.has(className)) {
        classMap.set(className, {
          className,
          students: new Set(),
        });
      }
      
      const classData = classMap.get(className)!;
      classData.students.add(sub.studentId);
    });

    return Array.from(classMap.values());
  };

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
        <h2 style={{ margin: 0, fontSize: 20 }}>📊 数据统计</h2>
        <Button
          theme="default"
          variant="outline"
          size="small"
          onClick={async () => {
            await Promise.all([refetchSubmissions(), refetchTasks(), refetchStudents()]);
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

      {/* ⭐ 任务筛选下拉框（控制饼图和班级完成情况） */}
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
        <span style={{ fontSize: 14, color: '#666', fontWeight: 600 }}>📊 选择任务：</span>
        <Select
          value={selectedTaskId}
          onChange={(value) => setSelectedTaskId(value as string)}
          style={{ width: 300 }}
          placeholder="选择要查看的任务"
        >
          {tasks.map(task => (
            <Option 
              key={task._id} 
              value={task._id!} 
              label={task.title}
            />
          ))}
        </Select>
        <span style={{ fontSize: 12, color: '#999' }}>
          （饼图和班级完成情况将根据所选任务动态显示）
        </span>
      </div>

      {/* ⭐ 任务完成情况饼图 + 班级完成情况统计（左右并排） */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: 24 }}>
        {/* 左侧：任务完成情况饼图 */}
        <div style={{ background: '#fff', padding: 16, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <ReactECharts option={getPieOption()} style={{ height: 400 }} />
        </div>

        {/* 右侧：班级完成情况统计 + 未完成学生名单 */}
        <div style={{ background: '#fff', padding: 16, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: 16, color: '#333' }}>班级完成情况统计</h3>
          
          {/* 班级完成情况表格 */}
          <div style={{ marginBottom: 20 }}>
            {getTaskClassStats(selectedTaskId).length > 0 ? (
              <Table
                rowKey="className"
                data={getTaskClassStats(selectedTaskId)}
                columns={[
                  { colKey: 'className', title: '班级', width: 100 },
                  { colKey: 'total', title: '提交数', width: 80 },
                  { colKey: 'completed', title: '已通过', width: 80 },
                  { 
                    colKey: 'rate', 
                    title: '完成率', 
                    width: 100,
                    cell: ({ row }: any) => {
                      const rate = row.total > 0 ? ((row.completed / row.total) * 100).toFixed(1) : '0';
                      return (
                        <span style={{ 
                          color: parseFloat(rate) >= 80 ? '#52c41a' : parseFloat(rate) >= 60 ? '#faad14' : '#f5222d',
                          fontWeight: 600
                        }}>
                          {rate}%
                        </span>
                      );
                    }
                  }
                ]}
                size="small"
                bordered
                pagination={false}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '20px', color: '#999' }}>
                该任务暂无提交记录
              </div>
            )}
          </div>

          {/* 未完成学生名单 */}
          <div style={{ 
            padding: '12px', 
            background: '#fff7e6', 
            border: '1px solid #ffd591',
            borderRadius: 6,
            maxHeight: 200,
            overflowY: 'auto'
          }}>
            <h4 style={{ margin: '0 0 12px 0', fontSize: 14, color: '#d46b08' }}>
              ⚠️ 未完成学生名单 ({getUncompletedStudents(selectedTaskId).length}人)
            </h4>
            {getUncompletedStudents(selectedTaskId).length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {getUncompletedStudents(selectedTaskId).map(student => (
                  <span 
                    key={student.studentId}
                    style={{ 
                      padding: '4px 10px',
                      background: '#fff',
                      border: '1px solid #ffd591',
                      borderRadius: 4,
                      fontSize: 12,
                      color: '#333'
                    }}
                  >
                    {student.name} ({student.studentId})
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#52c41a' }}>
                ✅ 所有学生均已提交该任务
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ⭐ 按任务导出审批通过记录 */}
      <div style={{ 
        background: '#fff', 
        padding: 16, 
        borderRadius: 8, 
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        marginBottom: 24 
      }}>
        <h3 style={{ marginBottom: 16 }}>📋 按任务导出审批通过记录</h3>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontSize: 14, color: '#666' }}>选择任务：</span>
          <Select
            value={exportTaskId}
            onChange={(value) => setExportTaskId(value as string)}
            style={{ width: 300 }}
            placeholder="选择要导出的任务"
          >
            {tasks.map(task => {
              const approvedCount = safeSubmissions.filter(
                s => s.taskId === task._id && (s.status || s.approvalStatus) === '已通过'
              ).length;
              return (
                <Option 
                  key={task._id} 
                  value={task._id!} 
                  label={`${task.title} (${approvedCount}条)`}
                />
              );
            })}
          </Select>
          <Button
            theme="primary"
            icon={<DownloadIcon />}
            onClick={handleExportApprovedByTask}
            disabled={!exportTaskId || safeSubmissions.filter(s => s.taskId === exportTaskId && (s.status || s.approvalStatus) === '已通过').length === 0}
          >
            导出审批通过记录
          </Button>
          <span style={{ fontSize: 12, color: '#999' }}>
            {exportTaskId && `当前任务已通过：${safeSubmissions.filter(s => s.taskId === exportTaskId && (s.status || s.approvalStatus) === '已通过').length} 条`}
          </span>
        </div>
      </div>

      {/* ⭐ 班级学生个人数据统计（保持不变，显示所有学生的汇总数据） */}
      <div style={{ 
        background: '#fff', 
        padding: 16, 
        borderRadius: 8, 
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)' 
      }}>
        <h3 style={{ marginBottom: 16 }}>👥 班级学生个人数据统计</h3>
        {getAllClassStats().map(classData => {
          const classSubmissions = safeSubmissions.filter(sub => {
            const subClassName = sub.studentId.includes('-') 
              ? sub.studentId.split('-')[0] 
              : '默认班级';
            return subClassName === classData.className;
          });

          const studentMap = new Map<string, { 
            studentName: string; 
            total: number; 
            passed: number; 
            avgScore: number;
          }>();

          classSubmissions.forEach(sub => {
            if (!studentMap.has(sub.studentId)) {
              studentMap.set(sub.studentId, {
                studentName: sub.studentName,
                total: 0,
                passed: 0,
                avgScore: 0
              });
            }
            
            const stats = studentMap.get(sub.studentId)!;
            stats.total += 1;
            // ⚠️ 兼容性修改: 检查status或approvalStatus字段
            if ((sub.status || sub.approvalStatus) === '已通过') stats.passed += 1;
            if (sub.aiScore) {
              const score = (sub.aiScore.accuracy + sub.aiScore.fluency + sub.aiScore.completeness) / 3;
              stats.avgScore = (stats.avgScore * (stats.total - 1) + score) / stats.total;
            }
          });

          const studentStats = Array.from(studentMap.entries()).map(([id, stats]) => ({
            studentId: id,
            ...stats,
            passRate: stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : '0',
          }));

          return (
            <div key={classData.className} style={{ marginBottom: 20 }}>
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                marginBottom: 12,
                padding: '8px 12px',
                background: '#f5f5f5',
                borderRadius: 4,
              }}>
                <h4 style={{ margin: 0, fontSize: 15, color: '#333' }}>
                  {classData.className}
                </h4>
                <Button
                  size="small"
                  variant="outline"
                  icon={<DownloadIcon />}
                  onClick={() => handleExportClassStudentStats(classData.className)}
                >
                  导出
                </Button>
              </div>
              <Table
                rowKey="studentId"
                data={studentStats}
                columns={[
                  { colKey: 'studentName', title: '学生姓名', width: 120 },
                  { colKey: 'total', title: '总提交数', width: 100 },
                  { colKey: 'passed', title: '已通过', width: 100 },
                  { 
                    colKey: 'passRate', 
                    title: '通过率', 
                    width: 100,
                    cell: ({ row }: any) => `${row.passRate}%`
                  }
                ]}
                size="small"
                bordered
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DataStats;
