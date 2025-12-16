
import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Loading } from 'tdesign-react';

const StudentDashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);

  // 等待数据初始加载
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 800);
    
    return () => clearTimeout(timer);
  }, []);

  // ⭐ 如果访问的是根路径 /student，自动跳转到 my-tasks
  useEffect(() => {
    if (location.pathname === '/student' || location.pathname === '/student/') {
      navigate('my-tasks', { replace: true });
    }
  }, [location.pathname, navigate]);

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        background: '#f0f2f5'
      }}>
        <Loading text="正在加载学习中心..." size="large" />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex' }}>
      {/* 左侧菜单 */}
      <div style={{ width: 200, background: '#001529', color: 'white', padding: 16 }}>
        <h2 style={{ textAlign: 'center', marginBottom: 24 }}>学习中心</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button onClick={() => navigate('my-tasks')} style={{ padding: 12, cursor: 'pointer' }}>我的任务</button>
          <button onClick={() => navigate('my-feedback')} style={{ padding: 12, cursor: 'pointer' }}>我的反馈</button>
          <button onClick={() => navigate('/')} style={{ padding: 12, cursor: 'pointer' }}>退出登录</button>
        </div>
      </div>
      
      {/* 右侧内容区 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ background: '#fff', padding: 16, borderBottom: '1px solid #e8e8e8' }}>
          <h3>学生学习中心</h3>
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

export default StudentDashboard;
