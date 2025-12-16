
import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';

const TeacherDashboard: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', display: 'flex' }}>
      {/* 左侧菜单 */}
      <div style={{ width: 200, background: '#001529', color: 'white', padding: 16 }}>
        <h2 style={{ textAlign: 'center', marginBottom: 24 }}>口语评测系统</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button onClick={() => navigate('student-management')} style={{ padding: 12, cursor: 'pointer' }}>学生管理</button>
          <button onClick={() => navigate('task-management')} style={{ padding: 12, cursor: 'pointer' }}>任务管理</button>
          <button onClick={() => navigate('feedback-approval')} style={{ padding: 12, cursor: 'pointer' }}>反馈审批</button>
          <button onClick={() => navigate('data-stats')} style={{ padding: 12, cursor: 'pointer' }}>数据统计</button>
          <button onClick={() => navigate('/')} style={{ padding: 12, cursor: 'pointer' }}>退出登录</button>
        </div>
      </div>
      
      {/* 右侧内容区 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ background: '#fff', padding: 16, borderBottom: '1px solid #e8e8e8' }}>
          <h3>教师工作台</h3>
        </div>
        <div style={{ flex: 1, padding: 24, background: '#f0f2f5' }}>
          <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;
