/**
 * 腾讯智聆口语评测 SDK 类型声明
 */

declare global {
  interface Window {
    /**
     * 腾讯智聆 SOE WebSocket SDK 主类
     */
    SowNewSocketSdk: {
      new (config: SOEConfig, isLog: boolean): SOEManager;
    };

    /**
     * Web 录音器类
     */
    WebRecorder: any;

    /**
     * SOE WebSocket 连接类
     */
    SoeNewConnect: any;
  }
}

/**
 * SOE 配置参数
 */
interface SOEConfig {
  /** 腾讯云密钥 Key */
  secretkey: string;
  /** 腾讯云密钥 ID */
  secretid: string;
  /** 腾讯云 APPID */
  appid: string;
  /** 临时密钥 token（可选） */
  token?: string;
  /** 参考文本（学生需要跟读的内容） */
  ref_text: string;
  /** 评测模式：1=词评测，2=句评测，3=段评测 */
  eval_mode?: number;
  /** 评分系数：1-4（数值越大打分越严格） */
  score_coeff?: number;
  /** 是否返回中间结果：0=否，1=是 */
  sentence_info_enabled?: number;
  /** 引擎类型，默认 16k_zh（16kHz 中文） */
  server_engine_type?: string;
  /** 文本模式：1=普通文本 */
  text_mode?: number;
}

/**
 * SOE 评测结果
 */
interface SOEEvaluationResult {
  /** 发音准确度（0-100） */
  pronAccuracy: number;
  /** 发音流利度（0-100） */
  pronFluency: number;
  /** 发音完整度（0-100） */
  pronCompletion: number;
  /** 逐词评分详情 */
  words?: Array<{
    /** 单词内容 */
    word: string;
    /** 单词准确度 */
    pronAccuracy: number;
    /** 单词流利度 */
    pronFluency: number;
    /** 单词开始时间（ms） */
    memBeginTime: number;
    /** 单词结束时间（ms） */
    memEndTime: number;
  }>;
  /** 建议分数 */
  suggestedScore?: number;
}

/**
 * SOE 管理器实例
 */
interface SOEManager {
  /** 开始评测回调 */
  OnRecognitionStart?: (result: any) => void;
  /** 实时评测变化回调 */
  OnRecognitionResultChange?: (result: any) => void;
  /** 评测完成回调 */
  OnRecognitionComplete?: (result: SOEEvaluationResult) => void;
  /** 错误回调 */
  OnError?: (error: any) => void;
  /** 录音结束回调 */
  OnRecorderStop?: (result: any) => void;
  /** 评测流程结束回调 */
  OnEvaluationComplete?: (result: any) => void;

  /** 开始录音和评测 */
  start(config?: Partial<SOEConfig>): Promise<void>;
  /** 停止录音和评测 */
  stop(): void;
  /** 下载日志 */
  OndownloadLogs(): any;
}

export {};
