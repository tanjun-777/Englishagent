
import React from 'react';
import { TaskProvider } from './TaskContext';
import { SubmissionProvider } from './SubmissionContext';
import { StudentProvider } from './StudentContext';

const AppContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <TaskProvider>
      <SubmissionProvider>
        <StudentProvider>
          {children}
        </StudentProvider>
      </SubmissionProvider>
    </TaskProvider>
  );
};

export default AppContextProvider;
