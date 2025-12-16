/**
 * 腾讯智聆口语评测 SDK 封装类
 * 用于学生作业录音的实时评测
 */

// 扩展 Window 接口，声明全局的 SOE SDK
declare global {
  interface Window {
    SowNewSocketSdk: any;
    WebRecorder: any;
    SoeNewConnect: any;
  }
}

interface SOEConfig {
  secretkey: string;
  secretid: string;
  appid: string;
  token?: string;
  ref_text: string; // 参考文本（任务内容）
  eval_mode?: number; // 评测模式：1=词，2=句，3=段
  score_coeff?: number; // 评分系数：1-4（越大越严格）
  sentence_info_enabled?: number; // 是否返回中间结果
  server_engine_type?: string; // 引擎类型
  text_mode?: number; // 文本模式
}

interface SOEScore {
  accuracy: number; // 准确度 (0-100)
  fluency: number; // 流利度 (0-100)
  completeness: number; // 完整度 (0-100)
}

interface SOEResult {
  pronAccuracy: number;
  pronFluency: number;
  pronCompletion: number;
  words?: Array<{
    word: string;
    pronAccuracy: number;
    pronFluency: number;
    memBeginTime: number;
    memEndTime: number;
  }>;
  suggestedScore?: number;
}

export class SOEEvaluator {
  private manager: any = null;
  private isInitialized: boolean = false;
  private config: SOEConfig;
  private audioBlob: Blob | null = null;

  // ⭐ 回调函数（接收腾讯云原始结果，不做转换）
  public onStart?: () => void;
  public onProgress?: (result: any) => void; // 实时结果
  public onComplete?: (result: any) => void; // ⭐ 完整原始结果（不转换）
  public onError?: (error: any) => void;

  constructor(refText: string) {
    // ⭐ 验证参考文本不超过30个单词
    const wordCount = refText.trim().split(/\s+/).length;
    if (wordCount > 30) {
      console.warn(`⚠️ 参考文本超过30个单词限制（当前：${wordCount}个），可能影响评测结果`);
    }
    
    // 默认配置（适配英语句子评测）
    this.config = {
      secretkey: '',
      secretid: '',
      appid: '',
      token: '',
      ref_text: refText,
      eval_mode: 1, // ⭐ 句子模式 (0=单词 1=句子 2=段落)
      score_coeff: 3.5, // 评分系数 (1.0=儿童 4.0=成人严格)
      sentence_info_enabled: 1, // 返回中间结果
      server_engine_type: '16k_en', // 16kHz 英文引擎
      text_mode: 0, // 0=普通文本 1=音素结构文本
    };
  }

  /**
   * 设置腾讯云密钥（应从后端安全获取）
   */
  setCredentials(secretId: string, secretKey: string, appId: string) {
    this.config.secretid = secretId;
    this.config.secretkey = secretKey;
    this.config.appid = appId;
  }

  /**
   * 初始化 SOE SDK
   */
  init(): boolean {
    if (!window.SowNewSocketSdk) {
      console.error('❌ 腾讯 SOE SDK 未加载，请检查 index.html 中的脚本引用');
      return false;
    }

    if (this.isInitialized) {
      console.warn('⚠️ SOE SDK 已初始化，跳过重复初始化');
      return true;
    }

    try {
      console.log('🎙️ 初始化腾讯智聆口语评测 SDK...');
      console.log('📝 评测文本:', this.config.ref_text);
      console.log('⚙️ 评测模式: eval_mode =', this.config.eval_mode);
      console.log('⚙️ 评分系数: score_coeff =', this.config.score_coeff);

      // 创建 SOE 管理器实例
      this.manager = new window.SowNewSocketSdk(this.config, true);

      // ⭐ 注册腾讯云 SDK 回调函数（匹配 SDK 实际接口）
      this.manager.OnEvaluationStart = (res: any) => {
        console.log('✅ SOE 评测已开始:', res);
        console.log('📊 腾讯云原始评测结果:', JSON.stringify(res, null, 2));
        this.onStart?.();
      };

      this.manager.OnEvaluationResultChange = (res: any) => {
        console.log('📊 SOE 实时评测变化:', res);
        console.log('📊 腾讯云原始结果:', JSON.stringify(res, null, 2));
        this.onProgress?.(res);
      };

      this.manager.OnEvaluationComplete = (res: any) => {
        console.log('✅ SOE 评测完成！完整结果:', res);
        console.log('📊 腾讯云完整原始结果:', JSON.stringify(res, null, 2));
        
        // ⭐ 直接传递腾讯云原始结果，不做任何转换
        this.onComplete?.(res);
      };

      this.manager.OnError = (res: any) => {
        console.error('❌ SOE 评测错误:', res);
        this.onError?.(res);
      };

      this.manager.OnRecorderStop = (res: any) => {
        console.log('🎤 录音结束，所有音频数据:', res);
      };

      this.isInitialized = true;
      console.log('✅ SOE SDK 初始化成功');
      return true;
    } catch (error) {
      console.error('❌ SOE SDK 初始化失败:', error);
      this.onError?.(error);
      return false;
    }
  }

  /**
   * 开始录音并评测
   */
  async start(): Promise<boolean> {
    if (!this.isInitialized) {
      console.error('❌ SOE SDK 未初始化，请先调用 init()');
      return false;
    }

    try {
      console.log('🎙️ 开始录音和评测...');
      await this.manager.start(this.config);
      return true;
    } catch (error) {
      console.error('❌ 启动录音失败:', error);
      this.onError?.(error);
      return false;
    }
  }

  /**
   * 停止录音和评测
   */
  stop(): void {
    if (!this.manager) {
      console.warn('⚠️ SOE SDK 管理器不存在');
      return;
    }

    try {
      console.log('⏹️ 停止录音和评测...');
      this.manager.stop();
    } catch (error) {
      console.error('❌ 停止录音失败:', error);
      this.onError?.(error);
    }
  }

  /**
   * 重置评测器（用于重新录音）
   */
  reset(): void {
    this.audioBlob = null;
    this.isInitialized = false;
    this.manager = null;
  }

  /**
   * 销毁评测器（清理资源）
   */
  destroy(): void {
    this.stop();
    this.reset();
  }
}

export default SOEEvaluator;
