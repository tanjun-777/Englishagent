
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, MessagePlugin, Loading } from 'tdesign-react';
import { UserIcon, LockOnIcon } from 'tdesign-icons-react';
import { app, ensureLogin } from '../utils/cloudbase';
import 'tdesign-react/es/style/index.css';

const { FormItem } = Form;

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // 初始化 CloudBase 登录
  useEffect(() => {
    const initCloudBase = async () => {
      try {
        await ensureLogin();
        console.log('CloudBase 初始化成功');
      } catch (error) {
        console.error('CloudBase 初始化失败:', error);
      } finally {
        setLoading(false);
      }
    };
    
    initCloudBase();
  }, []);

  const handleLogin = async () => {
    // 验证输入
    if (!account || !password) {
      MessagePlugin.warning('请输入账号和密码');
      return;
    }

    setIsLoggingIn(true);

    try {
      // 确保已登录 CloudBase
      await ensureLogin();
      
      // 从数据库查询用户
      const db = app.database();
      const result = await db.collection('users')
        .where({
          username: account,
          password: password
        })
        .get();

      console.log('用户查询结果:', result);

      if (result.data && result.data.length > 0) {
        const user = result.data[0];
        
        // 保存用户信息到 localStorage
        localStorage.setItem('currentUser', JSON.stringify({
          id: user._id,
          username: user.username,
          role: user.role,
          name: user.name
        }));

        MessagePlugin.success(`${user.role === 'teacher' ? '教师' : '学生'}登录成功`);
        
        setTimeout(() => {
          if (user.role === 'teacher') {
            navigate('/teacher');
          } else {
            navigate('/student');
          }
          setIsLoggingIn(false);
        }, 500);
      } else {
        MessagePlugin.error('账号或密码错误');
        setIsLoggingIn(false);
      }
    } catch (error) {
      console.error('登录失败:', error);
      MessagePlugin.error('登录失败，请重试');
      setIsLoggingIn(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleLogin();
    }
  };

  // 显示加载状态
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f0f2f5' }}>
        <Loading text="正在初始化..." size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f0f2f5' }}>
      <div style={{ width: 400, padding: 40, borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', backgroundColor: 'white' }}>
        <h2 style={{ textAlign: 'center', marginBottom: 24, fontSize: 24, fontWeight: 'bold' }}>英语口语学习与评测系统</h2>
        <Form labelWidth={0}>
          <FormItem>
            <Input 
              size="large" 
              prefixIcon={<UserIcon />} 
              value={account}
              onChange={(value) => setAccount(value)}
              onKeyPress={handleKeyPress}
              disabled={isLoggingIn}
              autoComplete="off"
              name="username-field"
            />
          </FormItem>
          <FormItem>
            <Input 
              type="password" 
              size="large" 
              prefixIcon={<LockOnIcon />} 
              value={password}
              onChange={(value) => setPassword(value)}
              onKeyPress={handleKeyPress}
              disabled={isLoggingIn}
              autoComplete="new-password"
              name="password-field"
            />
          </FormItem>
          <FormItem>
            <Button 
              theme="primary" 
              block 
              size="large" 
              onClick={handleLogin}
              loading={isLoggingIn}
              disabled={isLoggingIn}
            >
              {isLoggingIn ? '登录中...' : '登录'}
            </Button>
          </FormItem>
        </Form>
      </div>
    </div>
  );
};

export default LoginPage;
