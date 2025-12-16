import { HashRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import AppContextProvider from "./contexts/AppContextProvider";
import LoginPage from "./pages/LoginPage";
import TeacherDashboard from "./pages/TeacherDashboard";
import StudentDashboard from "./pages/StudentDashboard";
// Teacher pages
import StudentManagement from "./pages/teacher/StudentManagement";
import TaskManagement from "./pages/teacher/TaskManagement";
import FeedbackApproval from "./pages/teacher/FeedbackApproval";
import DataStats from "./pages/teacher/DataStats";
// Student pages
import MyTasks from "./pages/student/MyTasks";
import PracticePage from "./pages/student/PracticePage";
import MyFeedback from "./pages/student/MyFeedback";

import 'tdesign-react/es/style/index.css';

function App() {
  return (
    <AppContextProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/teacher" element={<TeacherDashboard />}>
            <Route index element={<Navigate to="student-management" replace />} />
            <Route path="student-management" element={<StudentManagement />} />
            <Route path="task-management" element={<TaskManagement />} />
            <Route path="feedback-approval" element={<FeedbackApproval />} />
            <Route path="data-stats" element={<DataStats />} />
          </Route>
          <Route path="/student" element={<StudentDashboard />}>
            <Route index element={<Navigate to="my-tasks" replace />} />
            <Route path="my-tasks" element={<MyTasks />} />
            <Route path="practice/:taskId" element={<PracticePage />} />
            <Route path="my-feedback" element={<MyFeedback />} />
          </Route>
          <Route path="*" element={<LoginPage />} />
        </Routes>
      </Router>
    </AppContextProvider>
  );
}

export default App;
