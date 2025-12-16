
import { app } from '../utils/cloudbase';

/**
 * 调用AI口语评测云函数
 * @param refText - 参考文本
 * @param speechData - Base64编码的音频数据
 */
export const callOralEvaluation = (refText: string, speechData: string) => {
  return app.callFunction({
    name: 'oral_evaluation',
    data: {
      refText,
      speechData,
    },
  });
};

// 未来可以添加更多与后端交互的API
