
import React, { useState } from 'react';
import { Table, Button, Dialog, Form, Input, MessagePlugin, Upload } from 'tdesign-react';
import * as XLSX from 'xlsx';
import { useStudents } from '../../contexts/StudentContext';

const { FormItem } = Form;

const StudentManagement: React.FC = () => {
  const { students, addStudent, updateStudent, deleteStudent, batchAddStudents, isLoading } = useStudents();
  const [visible, setVisible] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any>(null);
  const [form] = Form.useForm();

  // 处理文件上传和解析
  const handleFileUpload = (file: File) => {
    if (!file) {
      MessagePlugin.error('未选择文件');
      return false;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { header: ['studentId', 'name', 'class', 'password'] });
        
        // 假设第一行是表头，所以从第二行开始
        const newStudents = json.slice(1).map((item: any) => ({
          studentId: item.studentId,
          name: item.name,
          class: item.class,
          password: item.password || '123456', // 默认密码
        }));
        
        // 批量添加到数据库
        MessagePlugin.loading(`正在导入 ${newStudents.length} 条数据...`);
        await batchAddStudents(newStudents);
        MessagePlugin.close();
        MessagePlugin.success(`成功导入 ${newStudents.length} 条数据`);
      } catch (error) {
        MessagePlugin.close();
        MessagePlugin.error('文件导入失败，请确保文件格式正确');
        console.error('Excel import error:', error);
      }
    };
    reader.readAsArrayBuffer(file);

    return false; // 阻止 Upload 组件的默认上传行为
  };

  const columns = [
    { colKey: 'studentId', title: '学号' },
    { colKey: 'name', title: '姓名' },
    { colKey: 'class', title: '班级' },
    {
      colKey: 'operation',
      title: '操作',
      cell: ({ row }) => (
        <div>
          <Button theme="primary" variant="text" onClick={() => handleEdit(row)}>编辑</Button>
          <Button theme="danger" variant="text" onClick={() => handleDelete(row._id!)}>删除</Button>
        </div>
      ),
    },
  ];

  const handleAddStudent = () => {
    setEditingStudent(null);
    form.reset();
    setVisible(true);
  };

  const handleEdit = (student: any) => {
    setEditingStudent(student);
    form.setFieldsValue(student);
    setVisible(true);
  };

  const handleConfirm = async () => {
    try {
      await form.validate();
      const values = form.getFieldsValue(true);
      
      MessagePlugin.loading(editingStudent ? '正在保存...' : '正在添加...');
      
      if (editingStudent) {
        // 编辑模式 - 更新数据库
        await updateStudent(editingStudent._id!, values);
        MessagePlugin.close();
        MessagePlugin.success('编辑成功');
      } else {
        // 新增模式 - 添加到数据库
        await addStudent(values);
        MessagePlugin.close();
        MessagePlugin.success('添加成功');
      }
      
      setVisible(false);
      form.reset();
      setEditingStudent(null);
    } catch (error) {
      MessagePlugin.close();
      console.error('学生操作失败:', error);
      MessagePlugin.error('操作失败，请重试');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      MessagePlugin.loading('正在删除...');
      await deleteStudent(id);
      MessagePlugin.close();
      MessagePlugin.success('删除成功');
    } catch (error) {
      MessagePlugin.close();
      console.error('删除学生失败:', error);
      MessagePlugin.error('删除失败，请重试');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        <Button onClick={handleAddStudent}>添加学生</Button>
        <Upload
          accept=".xlsx, .xls"
          beforeUpload={handleFileUpload}
          showUploadProgress={false}
          trigger={(<Button variant="outline">批量导入</Button>)}
        />
      </div>
      <Table
        rowKey="_id"
        data={students}
        columns={columns}
        loading={isLoading}
        pagination={{ total: students.length, pageSize: 10 }}
      />

      <Dialog header={editingStudent ? "编辑学生" : "添加学生"} visible={visible} onConfirm={handleConfirm} onClose={() => setVisible(false)}>
        <Form form={form} labelWidth={80}>
          <FormItem label="学号" name="studentId" rules={[{ required: true }]}>
            <Input />
          </FormItem>
          <FormItem label="姓名" name="name" rules={[{ required: true }]}>
            <Input />
          </FormItem>
          <FormItem label="班级" name="class" rules={[{ required: true }]}>
            <Input />
          </FormItem>
          <FormItem label="密码" name="password" rules={[{ required: true }]}>
            <Input type="password" />
          </FormItem>
        </Form>
      </Dialog>
    </div>
  );
};

export default StudentManagement;
