import React, { useState } from 'react';
import { Table, Button, Tag, MessagePlugin } from 'tdesign-react';
import { useTasks } from '../../contexts/TaskContext';

// 本地定义 Task 类型（临时解决方案）
interface Task {
  _id?: string;
  title: string;
  content: string;
  timeRange: [string, string];
  status: string;
}

// ⭐ 任务状态映射（英文 -> 中文）
const statusMap: Record<string, string> = {
  'active': '进行中',
  'draft': '草稿',
  'archived': '已归档'
};

// ⭐ 任务状态主题映射
const statusThemeMap: Record<string, 'success' | 'warning' | 'default'> = {
  'active': 'success',
  'draft': 'warning',
  'archived': 'default'
};

const TaskManagement: React.FC = () => {
  const { tasks, addTask, deleteTask } = useTasks();
  const [visible, setVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    startTime: '',
    endTime: ''
  });

  const handleCreateTask = () => {
    setEditingTask(null);
    setFormData({ title: '', content: '', startTime: '', endTime: '' });
    setVisible(true);
  };

  const handleEdit = (task: Task) => {
    setEditingTask(task);
    setFormData({
      title: task.title,
      content: task.content,
      startTime: task.timeRange[0],
      endTime: task.timeRange[1]
    });
    setVisible(true);
  };

  const handleConfirm = async () => {
    // 验证表单
    if (!formData.title || !formData.content || !formData.startTime || !formData.endTime) {
      MessagePlugin.warning('请填写所有必填项');
      return;
    }

    try {
      // 将开始和结束时间组合成 timeRange
      const taskData = {
        title: formData.title,
        content: formData.content,
        timeRange: [formData.startTime, formData.endTime] as [string, string]
      };
      
      if (editingTask && editingTask._id) {
        // 编辑模式
        await deleteTask(editingTask._id);
        await addTask(taskData);
        MessagePlugin.success('任务编辑成功');
      } else {
        // 新增模式
        await addTask(taskData);
        MessagePlugin.success('任务创建成功');
      }
      
      setVisible(false);
      setEditingTask(null);
      setFormData({ title: '', content: '', startTime: '', endTime: '' });
    } catch (error) {
      MessagePlugin.error('操作失败，请稍后重试');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('确定要删除这个任务吗？')) return;
    
    try {
      await deleteTask(id);
      MessagePlugin.success('删除成功');
    } catch (error) {
      MessagePlugin.error('删除失败，请稍后重试');
    }
  };

  const columns = [
    { colKey: 'title', title: '任务标题' },
    { colKey: 'content', title: '内容', ellipsis: true },
    { 
      colKey: 'timeRange', 
      title: '起止时间', 
      cell: ({ row }: { row: Task }) => {
        if (!row.timeRange || !Array.isArray(row.timeRange) || row.timeRange.length < 2) {
          return '-';
        }
        return `${row.timeRange[0]} 至 ${row.timeRange[1]}`;
      }
    },
    {
      colKey: 'status',
      title: '状态',
      cell: ({ row }: { row: Task }) => {
        const statusText = statusMap[row.status] || row.status || '未知';
        const theme = statusThemeMap[row.status] || 'default';
        return (
          <Tag theme={theme} variant="light-outline">
            {statusText}
          </Tag>
        );
      },
    },
    {
      colKey: 'operation',
      title: '操作',
      cell: ({ row }: { row: Task }) => (
        <div>
          <Button theme="primary" variant="text" onClick={() => handleEdit(row)}>编辑</Button>
          <Button theme="danger" variant="text" onClick={() => handleDelete(row._id!)}>删除</Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button onClick={handleCreateTask}>创建任务</Button>
      </div>
      <Table
        rowKey="_id"
        data={tasks}
        columns={columns}
        pagination={{ total: tasks.length, pageSize: 10 }}
      />

      {/* 自定义模态框 */}
      {visible && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: 24,
            borderRadius: 8,
            width: 500,
            maxHeight: '80vh',
            overflow: 'auto'
          }}>
            <h3 style={{ marginBottom: 16 }}>{editingTask ? "编辑任务" : "创建任务"}</h3>
            
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 8 }}>任务标题 *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                style={{ width: '100%', padding: 8, border: '1px solid #ddd', borderRadius: 4 }}
                placeholder="请输入任务标题"
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 8 }}>开始时间 *</label>
              <input
                type="date"
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                style={{ width: '100%', padding: 8, border: '1px solid #ddd', borderRadius: 4 }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 8 }}>结束时间 *</label>
              <input
                type="date"
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                style={{ width: '100%', padding: 8, border: '1px solid #ddd', borderRadius: 4 }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 8 }}>任务内容 *</label>
              <textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                rows={4}
                style={{ width: '100%', padding: 8, border: '1px solid #ddd', borderRadius: 4 }}
                placeholder="请输入任务内容"
              />
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button onClick={() => setVisible(false)}>取消</Button>
              <Button theme="primary" onClick={handleConfirm}>确定</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskManagement;
